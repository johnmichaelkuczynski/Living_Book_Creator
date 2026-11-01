import { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, ChevronRight, Copy, Download, FileText, Loader2, X } from 'lucide-react';
import type { ChapterMap, ChapterSpan, ChapterSummary } from '../../../shared/chapters';
import { chapterSource } from '../../../shared/chapters';
import { Button } from '@/components/ui/button';

interface ChapterSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  text: string;
  documentTitle: string;
}

type SummaryByChapter = Record<string, ChapterSummary>;

async function readApiError(response: Response, fallback: string): Promise<string> {
  try {
    const payload = await response.json() as { error?: unknown };
    if (typeof payload.error === 'string' && payload.error.trim()) return payload.error;
  } catch {
    // Fall through to the HTTP status when the response isn't JSON.
  }
  return `${fallback} (${response.status}${response.statusText ? ` ${response.statusText}` : ''})`;
}

function safeFilename(value: string): string {
  const cleaned = value
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 80);
  return cleaned || 'chapter-summary';
}

export default function ChapterSummaryModal({
  isOpen,
  onClose,
  text,
  documentTitle,
}: ChapterSummaryModalProps) {
  const [chapterMap, setChapterMap] = useState<ChapterMap | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState('');
  const [summaries, setSummaries] = useState<SummaryByChapter>({});
  const [isMapping, setIsMapping] = useState(false);
  const [mappingError, setMappingError] = useState<string | null>(null);
  const [summarizingChapterId, setSummarizingChapterId] = useState<string | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [showSource, setShowSource] = useState(false);
  const [copied, setCopied] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const mapRequestId = useRef(0);
  const summaryRequestId = useRef(0);
  const mapController = useRef<AbortController | null>(null);
  const summaryController = useRef<AbortController | null>(null);
  const copiedTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedChapter = chapterMap?.chapters.find((chapter) => chapter.id === selectedChapterId);
  const selectedSummary = selectedChapter ? summaries[selectedChapter.id] : undefined;
  const isSelectedSummarizing = selectedChapter?.id === summarizingChapterId;

  useEffect(() => {
    if (!isOpen) return;

    setChapterMap(null);
    setSelectedChapterId('');
    setSummaries({});
    setMappingError(null);
    setSummaryError(null);
    setIsMapping(false);
    setSummarizingChapterId(null);
    setShowSource(false);
    setCopied(false);
    window.setTimeout(() => dialogRef.current?.focus(), 0);

    return () => {
      mapRequestId.current += 1;
      summaryRequestId.current += 1;
      mapController.current?.abort();
      summaryController.current?.abort();
      mapController.current = null;
      summaryController.current = null;
    };
  }, [isOpen, text]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => () => {
    if (copiedTimeout.current) clearTimeout(copiedTimeout.current);
  }, []);

  const identifyChapters = async () => {
    const requestId = ++mapRequestId.current;
    mapController.current?.abort();
    const controller = new AbortController();
    mapController.current = controller;
    setIsMapping(true);
    setMappingError(null);
    setChapterMap(null);
    setSelectedChapterId('');
    setSummaryError(null);
    setShowSource(false);
    try {
      const response = await fetch('/api/chapter-map', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(await readApiError(response, 'Unable to identify chapters'));
      const result = await response.json() as ChapterMap;
      if (requestId !== mapRequestId.current) return;
      setChapterMap(result);
      setSelectedChapterId((result.chapters.find(chapter => chapter.kind !== 'front-matter') ?? result.chapters[0])?.id ?? '');
    } catch (error) {
      if (controller.signal.aborted || requestId !== mapRequestId.current) return;
      setMappingError(error instanceof Error ? error.message : 'Unable to identify chapters');
    } finally {
      if (requestId === mapRequestId.current) {
        setIsMapping(false);
        mapController.current = null;
      }
    }
  };

  const selectChapter = (chapter: ChapterSpan) => {
    setSelectedChapterId(chapter.id);
    setSummaryError(null);
    setShowSource(false);
  };

  const summarizeChapter = async () => {
    if (!chapterMap || !selectedChapter) return;
    const requestId = ++summaryRequestId.current;
    summaryController.current?.abort();
    const controller = new AbortController();
    summaryController.current = controller;
    setSummarizingChapterId(selectedChapter.id);
    setSummaryError(null);
    try {
      const response = await fetch('/api/chapter-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          sourceHash: chapterMap.sourceHash,
          chapter: selectedChapter,
        }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(await readApiError(response, 'Unable to summarize this chapter'));
      const result = await response.json() as ChapterSummary;
      if (requestId !== summaryRequestId.current) return;
      setSummaries((current) => ({ ...current, [result.chapterId]: result }));
    } catch (error) {
      if (controller.signal.aborted || requestId !== summaryRequestId.current) return;
      setSummaryError(error instanceof Error ? error.message : 'Unable to summarize this chapter');
    } finally {
      if (requestId === summaryRequestId.current) {
        setSummarizingChapterId(null);
        summaryController.current = null;
      }
    }
  };

  const copySummary = async () => {
    if (!selectedSummary?.summary) return;
    try {
      await navigator.clipboard.writeText(selectedSummary.summary);
      setCopied(true);
      if (copiedTimeout.current) clearTimeout(copiedTimeout.current);
      copiedTimeout.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      setSummaryError('Could not copy the summary. Check clipboard permissions and try again.');
    }
  };

  const downloadSummary = () => {
    if (!selectedSummary?.summary) return;
    const blob = new Blob([selectedSummary.summary], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${safeFilename(documentTitle)}-${safeFilename(selectedSummary.title)}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  const sourceExcerpt = selectedChapter
    ? chapterSource(text).slice(selectedChapter.startOffset, selectedChapter.endOffset)
    : '';

  return (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-950/55 p-0 sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="chapter-summary-title"
        aria-describedby="chapter-summary-description"
        tabIndex={-1}
        className="flex min-h-0 max-h-[100dvh] w-full flex-col overflow-hidden bg-white text-slate-800 shadow-2xl outline-none sm:max-h-[90dvh] sm:max-w-5xl sm:rounded-xl"
      >
        <header className="flex shrink-0 items-start justify-between border-b border-slate-200 bg-slate-50 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-start gap-3">
            <div className="mt-0.5 rounded-lg bg-indigo-100 p-2 text-indigo-700">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="chapter-summary-title" className="text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
                Chapter summaries
              </h2>
              <p id="chapter-summary-description" className="mt-1 truncate text-sm text-slate-600">
                {documentTitle || 'Untitled document'}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close chapter summaries"
            className="ml-3 shrink-0 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto md:grid-cols-[minmax(230px,0.78fr)_minmax(0,1.6fr)] md:overflow-hidden">
          <aside className="flex min-h-0 flex-col border-b border-slate-200 bg-slate-50/70 md:border-b-0 md:border-r">
            <div className="space-y-3 border-b border-slate-200 p-4 sm:p-5">
              <div>
                <p className="text-sm font-semibold text-slate-900">Map the book</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Identify chapter and section boundaries before choosing one to summarize.
                </p>
              </div>
              <Button
                type="button"
                onClick={identifyChapters}
                disabled={isMapping || summarizingChapterId !== null || !text.trim()}
                className="w-full justify-center gap-2"
              >
                {isMapping ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <BookOpen className="h-4 w-4" aria-hidden="true" />}
                {isMapping ? 'Identifying chapters…' : chapterMap ? 'Identify chapters again' : 'Identify chapters'}
              </Button>
              {!text.trim() && <p className="text-xs text-slate-500">There is no text available to map.</p>}
            </div>

            {mappingError && (
              <div role="alert" className="m-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                <p>{mappingError}</p>
                <button
                  type="button"
                  onClick={identifyChapters}
                  className="mt-2 font-semibold underline underline-offset-2"
                >
                  Try again
                </button>
              </div>
            )}

            {isMapping && (
              <div role="status" aria-live="polite" className="space-y-3 p-4 sm:p-5">
                <div className="h-3 w-2/3 animate-pulse rounded bg-slate-200" />
                <div className="h-12 animate-pulse rounded-md bg-slate-100" />
                <div className="h-12 animate-pulse rounded-md bg-slate-100" />
                <p className="text-xs text-slate-500">Reading the document structure…</p>
              </div>
            )}

            {chapterMap && !isMapping && (
              <>
                <div className="flex items-center justify-between px-4 pb-2 pt-4 sm:px-5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Chapters &amp; sections</h3>
                  <span className="text-xs tabular-nums text-slate-500">{chapterMap.chapters.length}</span>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
                  {chapterMap.chapters.length ? (
                    <ul className="space-y-1" aria-label="Detected chapters and sections">
                      {chapterMap.chapters.map((chapter, index) => {
                        const isSelected = selectedChapterId === chapter.id;
                        return (
                          <li key={chapter.id}>
                            <button
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => selectChapter(chapter)}
                              className={`flex w-full items-start gap-2 rounded-md px-3 py-2.5 text-left transition-colors ${
                                isSelected
                                  ? 'bg-indigo-100 text-indigo-950'
                                  : 'text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-semibold tabular-nums ${
                                isSelected ? 'bg-indigo-700 text-white' : 'bg-slate-200 text-slate-600'
                              }`}>
                                {index + 1}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block break-words text-sm font-medium leading-snug">{chapter.title}</span>
                                <span className="mt-1 block text-xs capitalize text-slate-500">
                                  {chapter.kind.replace('-', ' ')} · {chapter.wordCount.toLocaleString()} words
                                </span>
                              </span>
                              {isSelected && <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-indigo-700" aria-hidden="true" />}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <div className="m-1 rounded-md border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-600">
                      No chapters were returned for this document.
                    </div>
                  )}
                </div>
                <div className="border-t border-slate-200 px-4 py-3 text-xs leading-relaxed text-slate-600 sm:px-5">
                  <span className="font-semibold text-slate-700">Mapping method: </span>
                  {chapterMap.method.replace('-', ' ')}. {chapterMap.notes}
                  <div className="mt-1 tabular-nums">{chapterMap.sourceWordCount.toLocaleString()} source words</div>
                </div>
              </>
            )}

            {!chapterMap && !isMapping && !mappingError && (
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
                <FileText className="h-8 w-8 text-slate-300" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-slate-700">No chapter map yet</p>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
                  Start by identifying the document’s chapter and section structure.
                </p>
              </div>
            )}
          </aside>

          <main className="flex min-h-[360px] min-w-0 flex-col md:min-h-0">
            {selectedChapter ? (
              <>
                <div className="border-b border-slate-200 px-4 py-4 sm:px-6">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="capitalize">{selectedChapter.kind.replace('-', ' ')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedChapter.wordCount.toLocaleString()} words</span>
                  </div>
                  <h3 className="mt-1 break-words text-xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-2xl">
                    {selectedChapter.title}
                  </h3>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">{selectedChapter.preview}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      onClick={summarizeChapter}
                      disabled={summarizingChapterId !== null}
                      className="gap-2"
                    >
                {isSelectedSummarizing ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <FileText className="h-4 w-4" aria-hidden="true" />}
                {isSelectedSummarizing ? 'Summarizing…' : selectedSummary ? 'Regenerate summary' : 'Summarize chapter'}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setShowSource((visible) => !visible)}
                      aria-expanded={showSource}
                    >
                      {showSource ? 'Hide source' : 'View source'}
                    </Button>
                  </div>
                  {summarizingChapterId && !isSelectedSummarizing && (
                    <p role="status" className="mt-2 text-sm text-slate-600">
                      Finishing the selected summary before starting another.
                    </p>
                  )}
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
                  {showSource && (
                    <section aria-label="Selected chapter source text" className="mb-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Source text</h4>
                      <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-slate-700">
                        {sourceExcerpt || 'No source text was found for this chapter span.'}
                      </pre>
                    </section>
                  )}

                  {summaryError && (
                    <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                      <p>{summaryError}</p>
                      <button
                        type="button"
                        onClick={summarizeChapter}
                        disabled={isSelectedSummarizing}
                        className="mt-2 font-semibold underline underline-offset-2 disabled:opacity-50"
                      >
                        Try again
                      </button>
                    </div>
                  )}

                  {isSelectedSummarizing ? (
                    <div role="status" aria-live="polite" className="space-y-4">
                      <div className="h-4 w-1/3 animate-pulse rounded bg-slate-200" />
                      <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
                      <div className="h-3 w-11/12 animate-pulse rounded bg-slate-100" />
                      <div className="h-3 w-4/5 animate-pulse rounded bg-slate-100" />
                      <p className="text-xs text-slate-500">Generating a summary for this chapter…</p>
                    </div>
                  ) : selectedSummary ? (
                    <section aria-labelledby="chapter-summary-result-heading">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h4 id="chapter-summary-result-heading" className="text-sm font-semibold text-slate-900">Chapter summary</h4>
                          <p className="mt-1 text-xs text-slate-500">
                            {selectedSummary.sourceWordCount.toLocaleString()} source words
                            {selectedSummary.segmentsProcessed > 0 && ` · ${selectedSummary.segmentsProcessed} segments processed`}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button type="button" variant="outline" size="sm" onClick={copySummary} className="gap-2">
                            {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                            {copied ? 'Copied' : 'Copy'}
                          </Button>
                          <Button type="button" variant="outline" size="sm" onClick={downloadSummary} className="gap-2">
                            <Download className="h-4 w-4" aria-hidden="true" />
                            Download
                          </Button>
                        </div>
                      </div>
                      <div className="whitespace-pre-wrap break-words text-sm leading-7 text-slate-700">
                        {selectedSummary.summary}
                      </div>
                    </section>
                  ) : (
                    <div className="flex min-h-40 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 px-6 py-8 text-center">
                      <FileText className="h-7 w-7 text-slate-300" aria-hidden="true" />
                      <p className="mt-3 text-sm font-medium text-slate-700">Ready when you are</p>
                      <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
                        Summarize only this selected chapter. Other chapters will remain untouched until selected.
                      </p>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
                <BookOpen className="h-9 w-9 text-slate-300" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-slate-700">
                  {chapterMap ? 'Select a chapter or section' : 'Your chapter workspace'}
                </p>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
                  {chapterMap
                    ? 'Choose one item from the detected list to review its preview and summary options.'
                    : 'Identify chapters to see the mapped structure and choose what to summarize.'}
                </p>
              </div>
            )}
          </main>
        </div>
        <footer className="flex shrink-0 justify-end border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-6">
          <Button type="button" variant="outline" onClick={onClose}>Close</Button>
        </footer>
      </div>
    </div>
  );
}
