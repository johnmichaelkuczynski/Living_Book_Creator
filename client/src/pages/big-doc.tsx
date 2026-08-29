import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import {
  ArrowLeft, BookOpen, ChevronRight, CloudUpload, Copy,
  Download, FileText, GitBranch, Loader2, Pause, RefreshCw, RotateCcw,
  ShieldCheck, Sparkles, UploadCloud, X, AlertCircle,
} from "lucide-react";
import { useVisitor } from "@/contexts/VisitorContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";

type DocumentRecord = { id: string; title: string; fileType: string; fileSize: number; wordCount?: number; chunkCount?: number; createdAt: string };
type Job = { id: string; documentId: string; status: "queued" | "running" | "completed" | "failed" | "cancelled"; phase?: string; progressCompleted?: number; progressTotal?: number; progressPercent?: number; currentItem?: string; error?: string; createdAt?: string; updatedAt?: string; completedAt?: string };
type Statement = { number: string; text: string; sources?: string[] };
type Tree = {
  title: string;
  levels: { level: number; statements: Statement[] }[];
  preservationLedger?: {
    id: string;
    kind: "REJECTS" | "CONFLICT_FLAG";
    text: string;
    sourceChunkIds: string[];
  }[];
};
type Detail = Job & { document?: DocumentRecord; cancelRequested?: boolean; events?: { timestamp?: string; message?: string; phase?: string }[]; result?: { tree?: Tree; audit?: { coverage?: number; conflicts?: string[]; gaps?: string[]; repairedBranches?: number } } };

const phaseNames = ["extracting", "mapping", "synthesizing", "auditing", "finalizing", "completed"];
const phaseLabels: Record<string, string> = { extracting: "Extracting text", mapping: "Mapping propositions", synthesizing: "Synthesizing branches", auditing: "Auditing coverage", finalizing: "Finalizing tree", completed: "Complete" };
const BIG_DOC_WORKSPACE_KEY = "bigDocWorkspaceToken";

function bigDocWorkspaceToken(): string {
  const existing = localStorage.getItem(BIG_DOC_WORKSPACE_KEY);
  if (existing) return existing;
  const created = crypto.randomUUID();
  localStorage.setItem(BIG_DOC_WORKSPACE_KEY, created);
  return created;
}
function authHeaders(json = false): Record<string, string> {
  return { ...(json ? { "Content-Type": "application/json" } : {}), Authorization: `Bearer ${bigDocWorkspaceToken()}` };
}
async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { credentials: "include", ...init, headers: { ...authHeaders(Boolean(init?.body && !(init.body instanceof FormData))), ...(init?.headers || {}) } });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || payload.message || `Request failed (${response.status})`);
  return payload as T;
}
function formatBytes(value: number) { if (!value) return "—"; const units = ["B", "KB", "MB", "GB"]; let i = 0; let n = value; while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; } return `${n.toFixed(i ? 1 : 0)} ${units[i]}`; }
function formatTree(tree: Tree) {
  return ["TRACTATUS TREE", "--------------", tree.title, "", ...tree.levels.flatMap((level) => [`--- Level ${level.level} (${level.statements.length} statements) ---`, "", ...level.statements.map((s) => `${s.number} ${s.text}`), ""])].join("\n");
}

export default function BigDocPage() {
  const { isLoading: visitorLoading, user } = useVisitor();
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sourceMode, setSourceMode] = useState<"file" | "text">("file");
  const [textTitle, setTextTitle] = useState("");
  const [textContent, setTextContent] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [starting, setStarting] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [selectedLevel, setSelectedLevel] = useState(1);
  const [error, setError] = useState("");

  const loadLists = useCallback(async () => {
    const [docs, priorJobs] = await Promise.all([
      api<{ documents: DocumentRecord[] }>("/api/big-doc/tractatus/documents"),
      api<{ jobs: Job[] }>("/api/big-doc/tractatus/jobs"),
    ]);
    setDocuments(docs.documents || []);
    setJobs(priorJobs.jobs || []);
    const ordered = [...(priorJobs.jobs || [])].sort((a, b) => new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime());
    const resume = ordered.find((j) => j.status === "running" || j.status === "queued") || ordered[0];
    if (resume) await selectJob(resume.id);
  }, []);

  const selectJob = useCallback(async (id: string) => {
    try { setDetail(await api<Detail>(`/api/big-doc/tractatus/jobs/${id}`)); setSelectedLevel(1); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not open this analysis."); }
  }, []);

  useEffect(() => { if (!visitorLoading && user) loadLists().catch((e) => setError(e instanceof Error ? e.message : "Could not load the workspace.")); }, [visitorLoading, user, loadLists]);
  useEffect(() => {
    if (!detail || (detail.status !== "running" && detail.status !== "queued")) return;
    const timer = window.setInterval(() => selectJob(detail.id), 2000);
    return () => window.clearInterval(timer);
  }, [detail, selectJob]);

  const acceptFile = (file?: File) => {
    if (!file) return;
    if (!["application/pdf", "text/plain", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"].includes(file.type) && !/\.(pdf|docx|txt)$/i.test(file.name)) { setError("Choose a PDF, DOCX, or TXT file."); return; }
    if (file.size > 25 * 1024 * 1024) { setError("Files must be 25 MB or smaller."); return; }
    setError(""); setSelectedFile(file);
  };
  const upload = async () => {
    if (!selectedFile) return;
    setUploading(true); setUploadPercent(0); setError("");
    try {
      const result = await new Promise<{ document: DocumentRecord }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/big-doc/tractatus/documents"); xhr.withCredentials = true;
        xhr.setRequestHeader("Authorization", `Bearer ${bigDocWorkspaceToken()}`);
        xhr.upload.onprogress = (event) => { if (event.lengthComputable) setUploadPercent(Math.round((event.loaded / event.total) * 100)); };
        xhr.onload = () => { const data = JSON.parse(xhr.responseText || "{}"); xhr.status >= 200 && xhr.status < 300 ? resolve(data) : reject(new Error(data.error || "Upload failed.")); };
        xhr.onerror = () => reject(new Error("Upload interrupted. Check your connection and try again."));
        const form = new FormData(); form.append("file", selectedFile); xhr.send(form);
      });
      setDocuments((current) => [result.document, ...current.filter((d) => d.id !== result.document.id)]); setSelectedFile(null); toast({ title: "Document ready", description: "Your source has been added to the workbench." });
    } catch (e) { setError(e instanceof Error ? e.message : "Upload failed."); } finally { setUploading(false); }
  };
  const saveText = async () => {
    if (!textContent.trim()) return;
    setUploading(true); setError("");
    try {
      const result = await api<{ document: DocumentRecord }>("/api/big-doc/tractatus/documents/text", {
        method: "POST",
        body: JSON.stringify({ title: textTitle.trim() || "Pasted text", text: textContent }),
      });
      setDocuments((current) => [result.document, ...current.filter((d) => d.id !== result.document.id)]);
      setTextTitle(""); setTextContent("");
      toast({ title: "Text ready", description: "Your text has been added to the Tractatus workbench." });
    } catch (e) { setError(e instanceof Error ? e.message : "Could not add text."); } finally { setUploading(false); }
  };
  const startJob = async (documentId: string) => {
    setStarting(true); setError("");
    try { const { job } = await api<{ job: Job }>("/api/big-doc/tractatus/jobs", { method: "POST", body: JSON.stringify({ documentId }), headers: authHeaders(true) }); setJobs((current) => [job, ...current]); await selectJob(job.id); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not start analysis."); } finally { setStarting(false); }
  };
  const jobAction = async (action: "cancel" | "retry") => {
    if (!detail) return; setBusyAction(true); setError("");
    try { await api(`/api/big-doc/tractatus/jobs/${detail.id}/${action}`, { method: "POST" }); await selectJob(detail.id); toast({ title: action === "cancel" ? "Analysis paused" : "Analysis restarted" }); }
    catch (e) { setError(e instanceof Error ? e.message : `Could not ${action} analysis.`); } finally { setBusyAction(false); }
  };
  const tree = detail?.result?.tree;
  const activeLevel = tree?.levels.find((level) => level.level === selectedLevel) || tree?.levels[0];
  const progress = detail?.progressPercent ?? (detail?.progressTotal ? ((detail.progressCompleted || 0) / detail.progressTotal) * 100 : 0);
  const copyTree = async () => { if (!tree) return; await navigator.clipboard.writeText(formatTree(tree)); toast({ title: "Tree copied", description: "The complete hierarchy is on your clipboard." }); };
  const downloadTree = () => { if (!tree) return; const href = URL.createObjectURL(new Blob([formatTree(tree)], { type: "text/plain" })); const a = document.createElement("a"); a.href = href; a.download = `${(tree.title || "tractatus-tree").replace(/\W+/g, "-").toLowerCase()}.txt`; a.click(); URL.revokeObjectURL(href); };

  if (visitorLoading) return <main className="min-h-[100dvh] bg-[#f4f0e8] p-8"><div className="mx-auto max-w-6xl animate-pulse space-y-5"><div className="h-8 w-72 rounded bg-[#d9d0c2]" /><div className="h-64 rounded-2xl bg-[#e7e0d4]" /><div className="h-48 rounded-2xl bg-[#e7e0d4]" /></div></main>;
  return (
    <main className="min-h-[100dvh] bg-[#f4f0e8] text-[#1d2830]">
      <header className="border-b border-[#c8c4b7] bg-[#172b35] text-[#f5f0e5]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 lg:px-8">
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-[#c8d8d4] transition-colors hover:text-white"><ArrowLeft className="h-4 w-4" /> Workspace</Link>
          <div className="flex items-center gap-3"><span className="hidden text-xs uppercase tracking-[0.2em] text-[#9ebcb6] sm:inline">Long-form reasoning</span><div className="h-2 w-2 rounded-full bg-[#d9a441]" /></div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-5 py-8 lg:px-8">
        <section className="mb-8 max-w-3xl">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#9a681d]"><GitBranch className="h-4 w-4" /> De novo document function</div>
          <h1 className="font-serif text-4xl leading-tight tracking-[-0.03em] text-[#172b35] md:text-6xl">Big Doc <em className="text-[#9a681d]">Tractatus Tree</em></h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-[#52616a]">Turn a book-scale source into a cumulative hierarchy of propositions. Every branch remains traceable, every phase is visible, and the finished tree can be taken with you.</p>
        </section>
        {error && <div role="alert" className="mb-5 flex items-center gap-3 rounded-lg border border-[#c5745a] bg-[#fff3ed] px-4 py-3 text-sm text-[#7c3326]"><AlertCircle className="h-4 w-4 shrink-0" />{error}<button className="ml-auto underline" onClick={() => setError("")}>Dismiss</button></div>}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(300px,.6fr)]">
          <Card className="overflow-hidden border-[#c8c4b7] bg-[#fbf8f1] shadow-[0_18px_50px_rgba(23,43,53,.08)]">
            <CardHeader className="border-b border-[#ded8cb] pb-5"><CardTitle className="flex items-center gap-3 font-serif text-2xl text-[#172b35]"><UploadCloud className="h-6 w-6 text-[#9a681d]" /> Add a source</CardTitle><p className="text-sm text-[#66747a]">Upload a document or type and paste text directly</p></CardHeader>
            <CardContent className="p-5">
              <div className="mb-5 grid grid-cols-2 rounded-lg bg-[#e8e3d8] p-1">
                <button onClick={() => setSourceMode("file")} className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors ${sourceMode === "file" ? "bg-[#fbf8f1] text-[#172b35] shadow-sm" : "text-[#66747a]"}`}>Upload / drag and drop</button>
                <button onClick={() => setSourceMode("text")} className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors ${sourceMode === "text" ? "bg-[#fbf8f1] text-[#172b35] shadow-sm" : "text-[#66747a]"}`}>Type or paste text</button>
              </div>
              {sourceMode === "file" ? <>
                <div role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()} onClick={() => inputRef.current?.click()} onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(e) => { e.preventDefault(); setDragging(false); acceptFile(e.dataTransfer.files[0]); }} className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-all ${dragging ? "border-[#9a681d] bg-[#f5ecd9] scale-[1.01]" : "border-[#bfc4bc] bg-[#f7f4ed] hover:border-[#9a681d] hover:bg-[#f5ecd9]"}`}>
                  <CloudUpload className="mx-auto mb-3 h-8 w-8 text-[#9a681d]" /><p className="font-medium text-[#263943]">{selectedFile ? selectedFile.name : "Drop a document here"}</p><p className="mt-1 text-sm text-[#768289]">{selectedFile ? `${formatBytes(selectedFile.size)} · ready to upload` : "PDF, DOCX, or TXT · maximum 25 MB"}</p>
                  <input ref={inputRef} type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={(e) => acceptFile(e.target.files?.[0])} />
                </div>
                {selectedFile && <div className="mt-4 flex items-center justify-between rounded-lg bg-[#edf0e9] px-3 py-2 text-sm"><span className="flex items-center gap-2"><FileText className="h-4 w-4 text-[#496d68]" /> {formatBytes(selectedFile.size)}</span><button aria-label="Remove selected file" onClick={() => setSelectedFile(null)}><X className="h-4 w-4 text-[#66747a]" /></button></div>}
                {uploading && <div className="mt-4"><div className="mb-2 flex justify-between text-xs text-[#66747a]"><span>Uploading source</span><span>{uploadPercent}%</span></div><Progress value={uploadPercent} className="h-2 bg-[#ded8cb]" /></div>}
                <Button onClick={upload} disabled={!selectedFile || uploading} className="mt-5 w-full bg-[#9a681d] text-[#fffaf0] hover:bg-[#805416]">{uploading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Uploading</> : <><UploadCloud className="mr-2 h-4 w-4" /> Add document</>}</Button>
              </> : <>
                <Input value={textTitle} onChange={(e) => setTextTitle(e.target.value)} placeholder="Document title (optional)" className="mb-3 border-[#bfc4bc] bg-[#fffdf8]" />
                <Textarea value={textContent} onChange={(e) => setTextContent(e.target.value)} placeholder="Type or paste your document here…" className="min-h-56 resize-y border-[#bfc4bc] bg-[#fffdf8] font-serif text-base leading-7" />
                <div className="mt-2 flex justify-between text-xs text-[#768289]"><span>{textContent.trim() ? `${textContent.trim().split(/\s+/).length.toLocaleString()} words` : "Ready for text"}</span><span>Maximum 1,000,000 characters</span></div>
                <Button onClick={saveText} disabled={!textContent.trim() || uploading || textContent.length > 5_000_000} className="mt-5 w-full bg-[#9a681d] text-[#fffaf0] hover:bg-[#805416]">{uploading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Adding text</> : <><FileText className="mr-2 h-4 w-4" /> Add text to workbench</>}</Button>
              </>}
            </CardContent>
          </Card>
          <Card className="border-[#c8c4b7] bg-[#e8ede7] shadow-none"><CardHeader><CardTitle className="flex items-center gap-2 font-serif text-xl text-[#172b35]"><ShieldCheck className="h-5 w-5 text-[#496d68]" /> Method in view</CardTitle></CardHeader><CardContent className="space-y-4 text-sm leading-6 text-[#52616a]"><p>Six cumulative levels move from foundational propositions to a concise whole.</p><div className="border-l-2 border-[#9a681d] pl-4"><p className="font-medium text-[#263943]">No silent waiting</p><p>Extraction, mapping, synthesis, audit, and finalization stay visible as they happen.</p></div><div className="border-l-2 border-[#496d68] pl-4"><p className="font-medium text-[#263943]">Audit before trust</p><p>Coverage, conflicts, gaps, and repaired branches are reported with the result.</p></div></CardContent></Card>
        </div>
        <section className="mt-8 grid gap-6 lg:grid-cols-[minmax(260px,.72fr)_minmax(0,1.28fr)]">
          <Card className="border-[#c8c4b7] bg-[#fbf8f1]"><CardHeader className="flex flex-row items-center justify-between"><CardTitle className="font-serif text-xl">Your sources</CardTitle><span className="rounded-full bg-[#e8ede7] px-2 py-1 text-xs text-[#496d68]">{documents.length}</span></CardHeader><CardContent className="space-y-2 pt-0">{documents.length === 0 ? <div className="rounded-lg border border-dashed border-[#c8c4b7] p-5 text-center text-sm text-[#768289]">Your document shelf is ready.</div> : documents.map((doc) => <div key={doc.id} className="group rounded-lg border border-transparent bg-[#f4f0e8] p-3 transition-colors hover:border-[#c8c4b7]"><div className="flex items-start gap-3"><FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#9a681d]" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-[#263943]">{doc.title}</p><p className="mt-1 text-xs text-[#768289]">{doc.fileType.toUpperCase()} · {formatBytes(doc.fileSize)}{doc.wordCount ? ` · ${doc.wordCount.toLocaleString()} words` : ""}</p></div><Button size="sm" variant="outline" disabled={starting} onClick={() => startJob(doc.id)} className="border-[#b7b9ab] bg-transparent text-xs hover:bg-[#e8ede7]">Analyze</Button></div></div>)}</CardContent></Card>
          <Card className="min-h-[420px] border-[#c8c4b7] bg-[#fbf8f1]"><CardHeader className="flex flex-row items-center justify-between border-b border-[#ded8cb]"><CardTitle className="flex items-center gap-2 font-serif text-xl"><BookOpen className="h-5 w-5 text-[#496d68]" /> Analysis record</CardTitle>{detail && <div className="flex gap-2">{(detail.status === "running" || detail.status === "queued") && <Button size="sm" variant="outline" onClick={() => jobAction("cancel")} disabled={busyAction}><Pause className="mr-1 h-3.5 w-3.5" /> Pause</Button>}{(detail.status === "failed" || detail.status === "cancelled") && <Button size="sm" variant="outline" onClick={() => jobAction("retry")} disabled={busyAction}><RotateCcw className="mr-1 h-3.5 w-3.5" /> Retry</Button>}</div>}</CardHeader>
            <CardContent className="p-5">
              {!detail ? <div className="flex min-h-[330px] flex-col items-center justify-center text-center text-[#768289]"><Sparkles className="mb-4 h-8 w-8 text-[#c3a15d]" /><p className="font-serif text-xl text-[#52616a]">Select a source to begin</p><p className="mt-2 max-w-sm text-sm">Completed trees and in-progress analyses will appear here.</p></div> : <><div className="mb-5 flex items-start justify-between gap-4"><div><p className="font-serif text-2xl text-[#172b35]">{detail.document?.title || documents.find((d) => d.id === detail.documentId)?.title || "Document analysis"}</p><p className="mt-1 text-xs uppercase tracking-[.16em] text-[#768289]">{detail.status}</p></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${detail.status === "completed" ? "bg-[#dce9df] text-[#356052]" : detail.status === "failed" ? "bg-[#f8dfd7] text-[#873b2e]" : "bg-[#f5ecd9] text-[#805416]"}`}>{phaseLabels[detail.phase || detail.status] || detail.status}</span></div>
                {(detail.status === "running" || detail.status === "queued") && <div className="mb-5 rounded-lg bg-[#f4f0e8] p-4"><div className="mb-2 flex justify-between text-sm"><span className="text-[#52616a]">{detail.currentItem || "Preparing the next passage…"}</span><span className="font-mono text-xs text-[#9a681d]">{Math.round(progress)}%</span></div><Progress value={progress} className="h-2 bg-[#ded8cb]" /><div className="mt-3 flex justify-between text-[11px] uppercase tracking-wider text-[#8a9494]">{phaseNames.map((phase) => <span key={phase} className={phase === detail.phase ? "font-bold text-[#9a681d]" : ""}>{phase === "completed" ? "done" : phase.slice(0, 4)}</span>)}</div></div>}
                {detail.status === "failed" && <div role="alert" className="mb-5 rounded-lg border border-[#c5745a] bg-[#fff3ed] p-4 text-sm text-[#7c3326]">{detail.error || "This analysis did not finish."}</div>}
                {tree ? <><div className="mb-4 flex items-center justify-between gap-3"><div className="flex gap-2"><Button variant="outline" size="sm" onClick={copyTree}><Copy className="mr-1.5 h-3.5 w-3.5" /> Copy all</Button><Button variant="outline" size="sm" onClick={downloadTree}><Download className="mr-1.5 h-3.5 w-3.5" /> Download</Button></div><span className="text-xs text-[#768289]">{tree.levels.reduce((n, l) => n + l.statements.length, 0)} propositions</span></div><div className="mb-4 grid grid-cols-3 gap-2 rounded-lg bg-[#e8ede7] p-3 text-center text-xs"><div><p className="font-mono text-lg text-[#356052]">{detail.result?.audit?.coverage ?? "—"}{detail.result?.audit?.coverage !== undefined ? "%" : ""}</p><p className="text-[#66747a]">coverage</p></div><div><p className="font-mono text-lg text-[#356052]">{detail.result?.audit?.conflicts?.length ?? 0}</p><p className="text-[#66747a]">conflicts</p></div><div><p className="font-mono text-lg text-[#356052]">{detail.result?.audit?.gaps?.length ?? 0}</p><p className="text-[#66747a]">gaps</p></div></div><div className="mb-4 flex gap-1 overflow-x-auto border-b border-[#ded8cb] pb-2">{tree.levels.slice(0, 6).map((level) => <button key={level.level} onClick={() => setSelectedLevel(level.level)} className={`whitespace-nowrap rounded-md px-3 py-2 text-xs font-semibold transition-colors ${activeLevel?.level === level.level ? "bg-[#172b35] text-[#f5f0e5]" : "text-[#66747a] hover:bg-[#e8ede7]"}`}>Level {level.level}<span className="ml-1 opacity-60">({level.statements.length})</span></button>)}</div><div className="max-h-[430px] overflow-y-auto pr-2">{activeLevel?.statements.map((statement) => <article key={statement.number} className="group grid grid-cols-[auto_1fr] gap-4 border-b border-[#eee9df] py-4 last:border-0"><span className="font-mono text-sm font-bold text-[#9a681d]">{statement.number}</span><div><p className="font-serif text-[17px] leading-7 text-[#263943]">{statement.text}</p>{statement.sources?.length ? <p className="mt-2 truncate text-[11px] uppercase tracking-wider text-[#8a9494]" title={statement.sources.join(", ")}>Source passages {statement.sources.length}</p> : null}</div></article>)}</div></> : <div className="rounded-lg border border-dashed border-[#c8c4b7] p-8 text-center text-sm text-[#768289]"><Loader2 className="mx-auto mb-3 h-5 w-5 animate-spin text-[#9a681d]" />The tree will surface here when synthesis is complete.</div>}
              </>}
            </CardContent>
          </Card>
        </section>
        <section className="mt-6"><div className="mb-3 flex items-center justify-between"><h2 className="font-serif text-xl text-[#172b35]">Prior analyses</h2><button onClick={() => loadLists().catch((e) => setError(e instanceof Error ? e.message : "Could not refresh."))} className="flex items-center gap-1 text-xs text-[#496d68] hover:text-[#172b35]"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button></div><div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">{jobs.length === 0 ? <p className="text-sm text-[#768289]">No analyses yet.</p> : jobs.map((job) => <button key={job.id} onClick={() => selectJob(job.id)} className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-sm ${detail?.id === job.id ? "border-[#9a681d] bg-[#f5ecd9]" : "border-[#c8c4b7] bg-[#fbf8f1]"}`}><div className={`h-2 w-2 rounded-full ${job.status === "completed" ? "bg-[#496d68]" : job.status === "failed" ? "bg-[#b65f4a]" : job.status === "cancelled" ? "bg-[#9a9890]" : "bg-[#d9a441]"}`} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-[#263943]">{documents.find((d) => d.id === job.documentId)?.title || `Document ${job.documentId}`}</p><p className="mt-1 text-xs capitalize text-[#768289]">{job.status} · {phaseLabels[job.phase || ""] || "analysis"}</p></div><ChevronRight className="h-4 w-4 text-[#9a9890]" /></button>)}</div></section>
      </div>
    </main>
  );
}