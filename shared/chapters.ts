export interface ChapterSpan {
  id: string;
  title: string;
  kind: "chapter" | "section" | "front-matter";
  startOffset: number;
  endOffset: number;
  wordCount: number;
  preview: string;
}

export interface ChapterMap {
  sourceHash: string;
  sourceWordCount: number;
  method: "headings" | "inferred" | "single-section";
  notes: string;
  chapters: ChapterSpan[];
}

export interface ChapterSummary {
  chapterId: string;
  title: string;
  summary: string;
  sourceWordCount: number;
  segmentsProcessed: number;
}

/** Offsets in a chapter map always refer to this shared plain-text representation. */
export function chapterSource(content: string): string {
  if (!/<(?:p|div|h[1-6]|br|section|article|span|body|html)\b/i.test(content)) return content.replace(/\r\n?/g, "\n");
  return content
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\b[^>]*\/?>/gi, "\n")
    .replace(/<\/?(?:p|div|h[1-6]|section|article|li|tr)\b[^>]*>/gi, "\n")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (_, encoded: string) => {
      const value = encoded[0].toLowerCase() === "x" ? parseInt(encoded.slice(1), 16) : Number(encoded);
      return value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : "\uFFFD";
    })
    .replace(/&(nbsp|amp|lt|gt|quot|apos);/gi, (_, name: string) =>
      ({ nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[name.toLowerCase()]!))
    .replace(/\r\n?/g, "\n");
}
