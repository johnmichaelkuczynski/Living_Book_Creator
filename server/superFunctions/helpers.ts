import crypto from "crypto";

export type SuperChunk = {
  ordinal: number;
  startOffset: number;
  endOffset: number;
  text: string;
  hash: string;
  wordCount: number;
};

export type SelectedSuperChunk = {
  id: string;
  ordinal: number;
  wordCount: number;
};

export function canonicalSuperChunkSelection(
  requestedIds: readonly string[],
  matchingChunks: readonly SelectedSuperChunk[],
): SelectedSuperChunk[] {
  const requested = new Set(requestedIds.map(id => id.toLowerCase()));
  if (!requested.size || requested.size !== requestedIds.length || matchingChunks.length !== requested.size) {
    throw new Error("Selected sections are invalid");
  }
  const selected = matchingChunks
    .filter(chunk => requested.has(chunk.id.toLowerCase()))
    .slice()
    .sort((left, right) => left.ordinal - right.ordinal);
  if (selected.length !== requested.size || new Set(selected.map(chunk => chunk.id.toLowerCase())).size !== selected.length) {
    throw new Error("Selected sections are invalid");
  }
  return selected;
}

export type Preservation = {
  assertions: string[];
  rejects: string[];
  assumptions: string[];
  terms: string[];
  entities: string[];
  conflicts: string[];
  sourceChunkIds: string[];
};

export function superSha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function normalizeSuperSource(value: string): string {
  return value.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .replace(/\u00A0/g, " ").replace(/[ \t]+\n/g, "\n")
    .replace(/\n{4,}/g, "\n\n\n").trim();
}

/**
 * Paragraph-aware deterministic partition. Every UTF-16 offset in the normalized
 * source belongs to exactly one chunk; joining chunk text reproduces the source.
 */
export function chunkSuperSource(text: string, targetWords = 1500, maxChars = 48000): SuperChunk[] {
  if (targetWords < 1 || maxChars < 1) throw new Error("chunk limits must be positive");
  if (!text.length) return [];
  const chunks: SuperChunk[] = [];
  let start = 0;
  while (start < text.length) {
    const hardEnd = Math.min(text.length, start + maxChars);
    const wordMatches = Array.from(text.slice(start, hardEnd).matchAll(/\S+/g));
    let end = hardEnd;
    if (wordMatches.length > targetWords) {
      const word = wordMatches[targetWords - 1];
      const afterWord = start + (word.index || 0) + word[0].length;
      const paragraphBreak = text.lastIndexOf("\n\n", afterWord);
      end = paragraphBreak > start ? paragraphBreak + 2 : afterWord;
    } else if (hardEnd < text.length) {
      const paragraphBreak = text.lastIndexOf("\n\n", hardEnd);
      if (paragraphBreak > start) end = paragraphBreak + 2;
    }
    if (end <= start) end = Math.min(text.length, start + maxChars);
    const chunkText = text.slice(start, end);
    chunks.push({
      ordinal: chunks.length, startOffset: start, endOffset: end, text: chunkText,
      hash: superSha256(chunkText), wordCount: (chunkText.match(/\S+/g) || []).length,
    });
    start = end;
  }
  validateChunkCoverage(text, chunks);
  return chunks;
}

export function validateChunkCoverage(text: string, chunks: readonly SuperChunk[]): true {
  let cursor = 0;
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    if (chunk.ordinal !== i || chunk.startOffset !== cursor || chunk.endOffset <= chunk.startOffset ||
      chunk.text !== text.slice(chunk.startOffset, chunk.endOffset) || chunk.hash !== superSha256(chunk.text)) {
      throw new Error(`invalid chunk coverage at ordinal ${i}`);
    }
    cursor = chunk.endOffset;
  }
  if (cursor !== text.length || chunks.map(chunk => chunk.text).join("") !== text) {
    throw new Error("chunks do not exactly cover source");
  }
  return true;
}

const fields: (keyof Preservation)[] = [
  "assertions", "rejects", "assumptions", "terms", "entities", "conflicts", "sourceChunkIds",
];

export function preservationClosure(values: unknown[]): Preservation {
  const result = Object.fromEntries(fields.map(field => [field, []])) as unknown as Preservation;
  for (const value of values) {
    const record = value && typeof value === "object" ? value as Record<string, unknown> : {};
    for (const field of fields) {
      const entries = Array.isArray(record[field]) ? record[field] : [];
      for (const entry of entries) {
        if (typeof entry === "string" && entry.trim()) result[field].push(entry.trim().slice(0, 500));
      }
    }
  }
  for (const field of fields) result[field] = Array.from(new Set(result[field])).sort();
  return result;
}

/** Stable data used for idempotency hashes; excludes timestamps and database ordering. */
export function canonicalSuperInput(values: unknown[]): string {
  const normalized = values.map(value => {
    const record = value && typeof value === "object" ? value as Record<string, unknown> : {};
    const closure = preservationClosure([record]);
    return {
      summary: typeof record.summary === "string" ? record.summary.slice(0, 1200) : "",
      ...closure,
    };
  });
  return JSON.stringify(normalized);
}

export function mechanicalSixLevels(statements: unknown[]): { level: number; statements: unknown[] }[] {
  if (!Array.isArray(statements)) throw new Error("statements must be an array");
  return Array.from({ length: 6 }, (_, index) => ({
    level: index + 1,
    statements: statements.filter(item => {
      const number = item && typeof item === "object" ? String((item as Record<string, unknown>).number || "") : "";
      const depth = number.endsWith(".0") ? 1 : number.split(".").length;
      return depth <= index + 1;
    }),
  }));
}

export type CanonicalSuperStatement = { number: string; text: string; sources: string[]; category: string };
export type CanonicalSuperHierarchy = { title: string; statements: CanonicalSuperStatement[] };

function statementDepth(number: string): number {
  const parts = number.split(".");
  return parts.length === 2 && parts[1] === "0" ? 1 : parts.length;
}

function compareNumber(left: string, right: string): number {
  const a = left.split(".").map(Number), b = right.split(".").map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const difference = (a[i] ?? -1) - (b[i] ?? -1);
    if (difference) return difference;
  }
  return 0;
}

/** Validates the sole stored hierarchy, independently of any model output. */
export function validateCanonicalSuperHierarchy(input: unknown, validSourceChunkIds: ReadonlySet<string>): CanonicalSuperHierarchy {
  const hierarchy = input as Partial<CanonicalSuperHierarchy>;
  if (!hierarchy || typeof hierarchy.title !== "string" || !hierarchy.title.trim() || !Array.isArray(hierarchy.statements)) {
    throw new Error("invalid canonical hierarchy shape");
  }
  const seen = new Set<string>();
  const statements = hierarchy.statements.map((entry): CanonicalSuperStatement => {
    const statement = entry as Partial<CanonicalSuperStatement>;
    const number = typeof statement.number === "string" ? statement.number.trim() : "";
    const text = typeof statement.text === "string" ? statement.text.trim() : "";
    if (!/^[1-9]\d*\.(?:0|[1-9]\d*(?:\.[1-9]\d*)*)$/.test(number) || statementDepth(number) > 6 || !text ||
      seen.has(number) || typeof statement.category !== "string" || !statement.category.trim() || !Array.isArray(statement.sources) ||
      statement.sources.some(source => typeof source !== "string" || !validSourceChunkIds.has(source))) {
      throw new Error(`invalid canonical statement ${number || "(missing number)"}`);
    }
    seen.add(number);
    return { number, text, category: statement.category.trim(), sources: Array.from(new Set(statement.sources)).sort() };
  });
  if (!statements.length) throw new Error("canonical hierarchy is empty");
  for (const statement of statements) {
    const parts = statement.number.split(".");
    if (parts.length === 2 && parts[1] === "0") continue;
    const parent = parts.length === 2 ? `${parts[0]}.0` : parts.slice(0, -1).join(".");
    if (!seen.has(parent)) throw new Error(`canonical hierarchy missing parent for ${statement.number}`);
  }
  statements.sort((a, b) => compareNumber(a.number, b.number));
  return { title: hierarchy.title.trim(), statements };
}

export function validateMechanicalSuperLevels(hierarchy: CanonicalSuperHierarchy, levels: unknown): true {
  if (!Array.isArray(levels) || levels.length !== 6) throw new Error("expected six cumulative levels");
  for (let index = 0; index < 6; index++) {
    const level = levels[index] as { level?: unknown; statements?: unknown };
    const expected = hierarchy.statements.filter(statement => statementDepth(statement.number) <= index + 1);
    if (level?.level !== index + 1 || !Array.isArray(level?.statements) ||
      JSON.stringify(level.statements) !== JSON.stringify(expected)) {
      throw new Error(`invalid cumulative level ${index + 1}`);
    }
  }
  return true;
}

/**
 * Deterministic bounded display tree. Full, untruncated preservation remains in
 * durable memory/results; coverage makes any concise display explicit to clients.
 */
export function buildCanonicalSuperHierarchy(
  title: string, preservation: Preservation, validSourceChunkIds: ReadonlySet<string>, perCategoryCap = 80, overview = "",
): { hierarchy: CanonicalSuperHierarchy; displayCoverage: Record<string, { total: number; displayed: number }> } {
  if (!Number.isSafeInteger(perCategoryCap) || perCategoryCap < 1) throw new Error("invalid display cap");
  const sourceCitations = preservation.sourceChunkIds.filter(id => validSourceChunkIds.has(id)).slice(0, 20);
  const categories: { name: keyof Omit<Preservation, "sourceChunkIds">; label: string }[] = [
    { name: "assertions", label: "Assertions" }, { name: "rejects", label: "Rejections" },
    { name: "assumptions", label: "Assumptions" }, { name: "terms", label: "Terms" },
    { name: "entities", label: "Entities" }, { name: "conflicts", label: "Conflicts" },
  ];
  const statements: CanonicalSuperStatement[] = [{
    number: "1.0", text: overview.trim().slice(0, 1200) || "Source synthesis and provenance index.", category: "overview", sources: sourceCitations,
  }];
  const displayCoverage: Record<string, { total: number; displayed: number }> = {};
  categories.forEach((category, index) => {
    const values = preservation[category.name];
    const root = index + 2;
    const displayed = Math.min(values.length, perCategoryCap);
    displayCoverage[category.name] = { total: values.length, displayed };
    statements.push({ number: `${root}.0`, text: `${category.label} (${values.length} preserved).`, category: category.name, sources: sourceCitations });
    values.slice(0, displayed).forEach((text, child) => statements.push({
      number: `${root}.${child + 1}`, text, category: category.name, sources: sourceCitations,
    }));
    if (values.length > displayed) statements.push({
      number: `${root}.${displayed + 1}`, text: `${values.length - displayed} additional ${category.label.toLowerCase()} are retained in the durable preservation closure and audit evidence.`,
      category: category.name, sources: sourceCitations,
    });
  });
  displayCoverage.sourceChunkIds = { total: preservation.sourceChunkIds.length, displayed: sourceCitations.length };
  const hierarchy = validateCanonicalSuperHierarchy({ title, statements }, validSourceChunkIds);
  return { hierarchy, displayCoverage };
}