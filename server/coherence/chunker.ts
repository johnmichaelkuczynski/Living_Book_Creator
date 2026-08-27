import { createHash } from "node:crypto";

export interface SegmentDraft {
  segmentIndex: number; text: string; wordCount: number; startOffset: number; endOffset: number;
  checksum: string; heading?: string; pageStart?: number; pageEnd?: number; metadata: Record<string, unknown>;
}
export interface HierarchyUnit { order: number; unitIndex: number; segmentIndexes: number[]; children?: string[]; }
export interface HierarchyPlan { direct: boolean; maxOrder: number; units: HierarchyUnit[]; }
export function selectSegmentIndexes(count: number, scope?: { fromSegment: number; toSegment: number }) {
  if (!scope) return Array.from({ length: count }, (_, i) => i);
  if (scope.fromSegment < 1 || scope.toSegment < scope.fromSegment || scope.toSegment > count) throw new Error("Invalid 1-based segment range.");
  return Array.from({ length: scope.toSegment - scope.fromSegment + 1 }, (_, i) => scope.fromSegment - 1 + i);
}

export const wordCount = (value: string) => {
  let count = 0, match: RegExpExecArray | null;
  const matcher = /\S+/g;
  while ((match = matcher.exec(value)) !== null) count++;
  return count;
};
const checksum = (value: string) => createHash("sha256").update(value).digest("hex");
function lastAtOrBefore<T extends { position: number }>(items: T[], position: number): T | undefined {
  let low = 0, high = items.length - 1, answer: T | undefined;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    if (items[middle].position <= position) {
      answer = items[middle]; low = middle + 1;
    } else high = middle - 1;
  }
  return answer;
}

/** Splits only at paragraph boundaries when possible and retains every source byte once. */
export function chunkDocument(text: string, targetWords = 650, minWords = 500, maxWords = 800): SegmentDraft[] {
  if (!text) return [];
  const pageBreaks = Array.from(text.matchAll(/\f/g), match => ({ position: match.index! }));
  const headings = Array.from(
    text.matchAll(/^(?:#{1,6}\s+.+|[A-Z][A-Z0-9 :,\-]{3,})$/gm),
    match => ({ position: match.index!, text: match[0].replace(/^#+\s*/, "").trim() }),
  );
  const pageAt = (position: number) => {
    let low = 0, high = pageBreaks.length;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (pageBreaks[middle].position < position) low = middle + 1;
      else high = middle;
    }
    return low + 1;
  };
  const headingAt = (position: number) => lastAtOrBefore(headings, position)?.text;
  const pieces: Array<{ start: number; end: number; words: number }> = [];
  const appendParagraph = (start: number, end: number) => {
    if (end <= start) return;
    const value = text.slice(start, end);
    let cursor = start, wordsInPiece = 0;
    const tokenMatcher = /\S+(?:\s+|$)/g;
    let token: RegExpExecArray | null;
    while ((token = tokenMatcher.exec(value)) !== null) {
      wordsInPiece++;
      if (wordsInPiece === maxWords) {
        const cut = start + token.index! + token[0].length;
        pieces.push({ start: cursor, end: cut, words: wordsInPiece });
        cursor = cut; wordsInPiece = 0;
      }
    }
    if (cursor < end) pieces.push({ start: cursor, end, words: wordsInPiece });
  };
  const paragraphBoundary = /\n[ \t]*\n/g;
  let paragraphStart = 0, boundary: RegExpExecArray | null;
  while ((boundary = paragraphBoundary.exec(text)) !== null) {
    const paragraphEnd = boundary.index + boundary[0].length;
    appendParagraph(paragraphStart, paragraphEnd);
    paragraphStart = paragraphEnd;
  }
  appendParagraph(paragraphStart, text.length);
  const result: SegmentDraft[] = []; let pending: typeof pieces = [], pendingWords = 0;
  const flush = () => {
    if (!pending.length) return;
    const start = pending[0].start, end = pending[pending.length - 1].end, value = text.slice(start, end);
    result.push({ segmentIndex: result.length, text: value, wordCount: wordCount(value), startOffset: start, endOffset: end,
      checksum: checksum(value), heading: headingAt(start), pageStart: pageAt(start), pageEnd: pageAt(Math.max(start, end - 1)), metadata: {} });
    pending = []; pendingWords = 0;
  };
  for (const piece of pieces) {
    const words = piece.words;
    if (pending.length && pendingWords + words > maxWords && pendingWords >= minWords) flush();
    pending.push(piece); pendingWords += words;
    if (pendingWords >= targetWords) flush();
  }
  flush();
  return result;
}

/** Order zero remains a single direct unit; higher orders recursively group bounded children. */
export function planHierarchy(segmentCount: number, fanout = 8): HierarchyPlan {
  if (segmentCount <= 1) return { direct: true, maxOrder: 0, units: [{ order: 0, unitIndex: 0, segmentIndexes: Array.from({ length: segmentCount }, (_, i) => i) }] };
  const units: HierarchyUnit[] = Array.from({ length: segmentCount }, (_, i) => ({ order: 0, unitIndex: i, segmentIndexes: [i] }));
  let previous = Array.from({ length: segmentCount }, (_, i) => `s${i}`), order = 1;
  while (previous.length > 1) {
    const next: string[] = [];
    for (let start = 0; start < previous.length; start += fanout) {
      const group = previous.slice(start, start + fanout), unitIndex = next.length;
      units.push({ order, unitIndex, segmentIndexes: [], children: group });
      next.push(`o${order}:${unitIndex}`);
    }
    previous = next; order++;
  }
  return { direct: false, maxOrder: order - 1, units };
}