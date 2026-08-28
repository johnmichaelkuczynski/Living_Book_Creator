import crypto from "crypto";

export type SourceChunk = { ordinal: number; startOffset: number; endOffset: number; text: string; hash: string; wordCount: number };
export type HierarchyStatement = { number: string; text: string; sources?: string[] };
export type CanonicalHierarchy = { title: string; statements: HierarchyStatement[] };
export const MODEL_VISIBLE_MAP_MAX_CHARS = 24000;
export const MODEL_MAP_GROUP_PROMPT_MAX_CHARS = 145000;

export function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

/** Converts extractor HTML into stable, non-markup source text. */
export function normalizeExtractedHtml(html: string): string {
  const text = html
    .replace(/<\s*br\s*\/?\s*>/gi, "\n")
    .replace(/<\/(?:p|h[1-6]|li|div|tr)>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'")
    .replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n").replace(/[ \t]{2,}/g, " ").trim();
  return text;
}

/** Paragraph-aware chunks.  The slices deliberately include every source byte exactly once. */
export function chunkNormalizedText(text: string, targetWords = 1200, maxChars = 40000): SourceChunk[] {
  if (targetWords < 1 || maxChars < 1) throw new Error("chunk limits must be positive");
  if (!/\S/.test(text)) return [];
  const paragraphs: { start: number; end: number; words: number }[] = [];
  const paragraph = /\S[\s\S]*?(?=\n\s*\n|$)/g;
  let found: RegExpExecArray | null;
  while ((found = paragraph.exec(text)) !== null) {
    const value = found[0];
    paragraphs.push({ start: found.index, end: found.index + value.length, words: (value.match(/\S+/g) || []).length });
  }
  const boundaries: number[] = [0];
  let words = 0;
  for (const p of paragraphs) {
    if (words && words + p.words > targetWords) {
      boundaries.push(p.start);
      words = 0;
    }
    words += p.words;
  }
  if (boundaries[boundaries.length - 1] !== text.length) boundaries.push(text.length);
  const cappedBoundaries: number[] = [0];
  for (let range = 0; range < boundaries.length - 1; range++) {
    let cursor = boundaries[range];
    const rangeEnd = boundaries[range + 1];
    while (cursor < rangeEnd) {
      const scanEnd = Math.min(rangeEnd, cursor + maxChars);
      const boundedWindow = text.slice(cursor, scanEnd);
      const wordsInRange = Array.from(boundedWindow.matchAll(/\S+/g));
      let endOffset = scanEnd;
      if (wordsInRange.length > targetWords) {
        const lastTarget = wordsInRange[targetWords - 1];
        endOffset = cursor + (lastTarget.index || 0) + lastTarget[0].length;
      }
      if (endOffset <= cursor) endOffset = Math.min(rangeEnd, cursor + 1);
      cappedBoundaries.push(endOffset);
      cursor = endOffset;
    }
  }
  return cappedBoundaries.slice(0, -1).map((startOffset, ordinal) => {
    const endOffset = cappedBoundaries[ordinal + 1];
    const chunkText = text.slice(startOffset, endOffset);
    return { ordinal, startOffset, endOffset, text: chunkText, hash: sha256(chunkText), wordCount: (chunkText.match(/\S+/g) || []).length };
  });
}

export type PreservationLedgerItem = {
  id: string;
  kind: "REJECTS" | "CONFLICT_FLAG";
  text: string;
  sourceChunkIds: string[];
  quote?: string;
};

export function validatePreservationLedger(value: unknown): PreservationLedgerItem[] {
  if (!Array.isArray(value)) throw new Error("ledger must be an array");
  const ids = new Set<string>();
  return value.map((entry): PreservationLedgerItem => {
    const item = entry as Partial<PreservationLedgerItem>;
    if (!item || typeof item.id !== "string" || !item.id || ids.has(item.id) ||
      (item.kind !== "REJECTS" && item.kind !== "CONFLICT_FLAG") ||
      typeof item.text !== "string" || !item.text || item.text.length > 400 ||
      !Array.isArray(item.sourceChunkIds) || !item.sourceChunkIds.length ||
      item.sourceChunkIds.some(id => typeof id !== "string" || !id) ||
      (item.quote !== undefined && (typeof item.quote !== "string" || !item.quote))) {
      throw new Error("invalid preservation ledger item");
    }
    ids.add(item.id);
    return { id: item.id, kind: item.kind, text: item.text, sourceChunkIds: Array.from(new Set(item.sourceChunkIds)).sort(), ...(item.quote ? { quote: item.quote } : {}) };
  });
}

const VISIBLE_ARRAY_CAPS: Record<string, number> = {
  claims: 20, outline: 20, terms: 10, entities: 10, asserts: 20,
  rejects: 20, assumes: 20, conflictFlags: 20,
};

/** Creates deterministic, prompt-safe map data and excludes all server-only closure/ledger fields. */
export function modelVisibleMapData(value: unknown, maxChars = MODEL_VISIBLE_MAP_MAX_CHARS): Record<string, unknown> {
  const source = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const key of ["thesis", "summary"]) {
    if (typeof source[key] === "string") result[key] = source[key].slice(0, 400);
  }
  for (const [key, cap] of Object.entries(VISIBLE_ARRAY_CAPS)) {
    if (!Array.isArray(source[key])) continue;
    result[key] = source[key].slice(0, cap).map(entry => {
      if (typeof entry === "string") return entry.slice(0, 400);
      if (!entry || typeof entry !== "object") return "";
      const item = entry as Record<string, unknown>;
      const visible: Record<string, unknown> = {};
      for (const field of ["id", "text", "quote"]) {
        if (typeof item[field] === "string") visible[field] = item[field].slice(0, 400);
      }
      if (Array.isArray(item.childClaimIds)) visible.childClaimIds = item.childClaimIds.slice(0, 20).filter(id => typeof id === "string");
      return visible;
    });
  }
  // Drop trailing entries until serialization is under the hard cap.
  while (JSON.stringify(result).length > maxChars) {
    const key = Object.keys(VISIBLE_ARRAY_CAPS).reverse().find(name => Array.isArray(result[name]) && (result[name] as unknown[]).length);
    if (!key) throw new Error("model-visible map exceeds character budget");
    (result[key] as unknown[]).pop();
  }
  return result;
}

export function modelVisibleMapGroupPrompt(values: unknown[]): string {
  if (!Array.isArray(values) || values.length > 6) throw new Error("model map group exceeds six inputs");
  const serialized = JSON.stringify(values.map(value => modelVisibleMapData(value)));
  if (serialized.length > MODEL_MAP_GROUP_PROMPT_MAX_CHARS) throw new Error("model map group prompt exceeds hard character cap");
  return serialized;
}

export function buildRetrospectiveContext(previousMaps: unknown[], currentChunk: string, maxChars = 6000): string {
  const current = currentChunk.toLocaleLowerCase();
  const entries = previousMaps.map((value, ordinal) => {
    const map = modelVisibleMapData(value, maxChars);
    const terms = Array.isArray(map.terms) ? map.terms.filter(term => typeof term === "string") as string[] : [];
    const relevant = terms.some(term => term.length > 1 && current.includes(term.toLocaleLowerCase()));
    return { ordinal, relevant, map: modelVisibleMapData({
      summary: map.summary, terms: map.terms, rejects: map.rejects, conflictFlags: map.conflictFlags,
    }, maxChars) };
  }).sort((a, b) => Number(b.relevant) - Number(a.relevant) || b.ordinal - a.ordinal);
  const selected: unknown[] = [];
  for (const entry of entries) {
    const candidate = JSON.stringify([...selected, entry.map]);
    if (candidate.length <= maxChars) selected.push(entry.map);
  }
  return JSON.stringify(selected);
}

function depth(number: string): number {
  const p = number.split(".");
  return p.length === 2 && p[1] === "0" ? 1 : p.length;
}
function compare(a: string, b: string): number {
  const aa = a.split(".").map(Number), bb = b.split(".").map(Number);
  for (let i = 0; i < Math.max(aa.length, bb.length); i++) {
    const d = (aa[i] ?? -1) - (bb[i] ?? -1);
    if (d) return d;
  }
  return 0;
}

/** No-model validator/exporter used both by the worker and tests. */
export function validateAndExportHierarchy(input: unknown, validSources?: ReadonlySet<string>): { hierarchy: CanonicalHierarchy; levels: { level: number; statements: HierarchyStatement[] }[] } {
  const source = input as { title?: unknown; statements?: unknown };
  if (!source || typeof source.title !== "string" || !Array.isArray(source.statements) || !source.title.trim()) throw new Error("invalid hierarchy shape");
  const seen = new Set<string>();
  if (source.statements.length > 200) throw new Error("too many hierarchy statements");
  const statements = source.statements.map((v): HierarchyStatement => {
    const item = v as { number?: unknown; text?: unknown; sources?: unknown };
    const number = typeof item.number === "string" ? item.number.trim() : "";
    const text = typeof item.text === "string" ? item.text.trim() : "";
    if (!/^[1-9]\d*\.(?:0|[1-9]\d*(?:\.[1-9]\d*)*)$/.test(number) || !text || text.length > 400 || depth(number) > 6 || seen.has(number)) throw new Error("invalid hierarchy statement");
    seen.add(number);
    if (item.sources !== undefined && (!Array.isArray(item.sources) || item.sources.some(x => typeof x !== "string" || !x.trim()))) {
      throw new Error("invalid hierarchy sources");
    }
    const sources = Array.isArray(item.sources) ? item.sources.map(x => (x as string).trim()) : [];
    if (!sources.length || sources.length > 20 || (validSources && sources.some(sourceId => !validSources.has(sourceId)))) throw new Error("invalid hierarchy citations");
    return { number, text, sources };
  });
  if (!statements.length) throw new Error("empty hierarchy");
  for (const s of statements) {
    const p = s.number.split(".");
    if (p.length === 2 && p[1] === "0") continue;
    const parent = p.length === 2 ? `${p[0]}.0` : p.slice(0, -1).join(".");
    if (!seen.has(parent)) throw new Error(`missing parent for ${s.number}`);
  }
  statements.sort((a, b) => compare(a.number, b.number));
  const hierarchy = { title: source.title.trim(), statements };
  return { hierarchy, levels: Array.from({ length: 6 }, (_, i) => ({ level: i + 1, statements: statements.filter(s => depth(s.number) <= i + 1) })) };
}