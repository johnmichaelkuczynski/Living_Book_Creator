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
  claims: PreservedSuperClaim[];
};

export type SuperClaimKind = "assertions" | "rejects" | "assumptions" | "conflicts";
export type PreservedSuperClaim = {
  text: string;
  kind: SuperClaimKind;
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

const fields: (keyof Omit<Preservation, "claims">)[] = [
  "assertions", "rejects", "assumptions", "terms", "entities", "conflicts", "sourceChunkIds",
];
const claimKinds: SuperClaimKind[] = ["assertions", "rejects", "assumptions", "conflicts"];

export function isCompleteSuperAssertion(text: string): boolean {
  const normalized = text.trim();
  if (normalized.length < 16 || normalized.split(/\s+/).length < 4 || !/[.!]$/.test(normalized) || /[?]$/.test(normalized)) return false;
  if (/\b(?:summary|overview|introduction|following topics?|following concepts?)\b/i.test(normalized)) return false;
  if (/^(assertions|rejections|assumptions|terms|entities|conflicts|overview|summary|introduction|section|chapter)\s*(?:\(|:|$)/i.test(normalized)) return false;
  if (/^(?:this|the|a|an)?\s*(?:document|source|text|passage|excerpt|material|work|book|article|paper|manuscript|essay|report|discussion|chapter|section|volume|page|overview|summary|introduction|analysis|author|writer)\b/i.test(normalized)) return false;
  if (/^(?:this|the|an?)\s+argument\s+(?:contains?|summari[sz]es?|presents?|lists?)\s+(?:several|many|the|these|those)?\s*(?:claims?|arguments?|topics?|concepts?)/i.test(normalized)) return false;
  if (/^(?:there (?:is|are|were)|(?:this|the|an?)\s+(?:source|document|text|analysis)\s+(?:contains?|has|includes?|preserves?|lists?))\b.*\b(?:assertions?|rejections?|rejects?|assumptions?|terms?|entities|conflicts?|claims?|statements?|nodes?|categories)\b/i.test(normalized)) return false;
  const inventoryNoun = "(?:assertions?|rejections?|rejects?|assumptions?|terms?|entities|conflicts?|claims?|statements?|nodes?|categories)";
  if (new RegExp(`\\b(?:inventory|count|total|list)\\s+(?:of\\s+)?(?:\\d+\\s+)?${inventoryNoun}\\b`, "i").test(normalized)) return false;
  if (new RegExp(`\\b(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|several|many)\\s+(?:additional\\s+|preserved\\s+)?${inventoryNoun}\\b`, "i").test(normalized)) return false;
  if (new RegExp(`^(?:the|these|those|all|some|many|several)?\\s*(?:assertions|rejections|rejects|assumptions|terms|entities|conflicts|statements|nodes|categories)\\b`, "i").test(normalized)) return false;
  if (/^\d+\s+(?:additional|preserved)\b/i.test(normalized) || /\b(?:additional|preserved)\s*\)?\.?$/i.test(normalized)) return false;
  const finiteVerb = /\b(?:is|are|was|were|has|have|had|does|do|did|can|could|may|might|must|shall|should|will|would|requires?|depends?|entails?|implies?|enables?|involves?|consists?|contains?|constitutes?|supports?|conflicts?|rejects?|explains?|predicts?|precedes?|follows?|transmits?|acquires?|articulates?|evaluates?|demonstrates?|remains?|becomes?|exists?|occurs?|arises?|appears?|means?|refers?|belongs?|differs?|allows?|prevents?|provides?|assumes?|asserts?|holds?|shows?|establishes?|proves?|fails?|succeeds?)\b/i;
  return finiteVerb.test(normalized);
}

export function preservedSuperClaimClosure(values: unknown[]): PreservedSuperClaim[] {
  const claims = new Map<string, PreservedSuperClaim>();
  for (const value of values) {
    const record = value && typeof value === "object" ? value as Record<string, unknown> : {};
    const sources = Array.isArray(record.sourceChunkIds)
      ? Array.from(new Set(record.sourceChunkIds.filter((item): item is string => typeof item === "string" && !!item.trim()))).sort()
      : [];
    if (!sources.length) continue;
    const hasClaimLedger = Array.isArray(record.claims);
    if (hasClaimLedger) {
      for (const entry of record.claims as unknown[]) {
        const claim = entry && typeof entry === "object" ? entry as Partial<PreservedSuperClaim> : {};
        if (typeof claim.text !== "string" || !claimKinds.includes(claim.kind as SuperClaimKind) ||
          !Array.isArray(claim.sourceChunkIds) || !isCompleteSuperAssertion(claim.text)) continue;
        const validSources = Array.from(new Set(claim.sourceChunkIds.filter(source => typeof source === "string" && !!source.trim()))).sort();
        if (!validSources.length) continue;
        const key = `${claim.kind}:${claim.text.trim().toLocaleLowerCase()}`;
        const existing = claims.get(key);
        claims.set(key, {
          text: claim.text.trim().slice(0, 500),
          kind: claim.kind as SuperClaimKind,
          sourceChunkIds: Array.from(new Set([...(existing?.sourceChunkIds || []), ...validSources])).sort(),
        });
      }
      continue;
    }
    for (const kind of claimKinds) {
      const entries = Array.isArray(record[kind]) ? record[kind] : [];
      for (const entry of entries) {
        if (typeof entry !== "string") continue;
        const text = entry.trim().slice(0, 500);
        if (!isCompleteSuperAssertion(text)) continue;
        const key = `${kind}:${text.toLocaleLowerCase()}`;
        const existing = claims.get(key);
        claims.set(key, {
          text,
          kind,
          sourceChunkIds: Array.from(new Set([...(existing?.sourceChunkIds || []), ...sources])).sort(),
        });
      }
    }
  }
  return Array.from(claims.values()).sort((left, right) =>
    claimKinds.indexOf(left.kind) - claimKinds.indexOf(right.kind) || left.text.localeCompare(right.text));
}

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
  result.claims = preservedSuperClaimClosure(values);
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

export type CanonicalSuperStatement = { number: string; text: string; sources: string[]; category: SuperClaimKind };
export type CanonicalSuperHierarchy = { title: string; statements: CanonicalSuperStatement[] };
export type CanonicalSuperOrganizationNode = { text: string; parentText: string | null };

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
export function validateCanonicalSuperHierarchy(
  input: unknown,
  validSourceChunkIds: ReadonlySet<string>,
  claimLedger?: readonly PreservedSuperClaim[],
): CanonicalSuperHierarchy {
  const hierarchy = input as Partial<CanonicalSuperHierarchy>;
  if (!hierarchy || typeof hierarchy.title !== "string" || !hierarchy.title.trim() || !Array.isArray(hierarchy.statements)) {
    throw new Error("invalid canonical hierarchy shape");
  }
  const seen = new Set<string>();
  const statements = hierarchy.statements.map((entry): CanonicalSuperStatement => {
    const statement = entry as Partial<CanonicalSuperStatement>;
    const number = typeof statement.number === "string" ? statement.number.trim() : "";
    const text = typeof statement.text === "string" ? statement.text.trim() : "";
    const category = statement.category as SuperClaimKind;
    const ledgerClaim = claimLedger?.find(claim => claim.kind === category && claim.text === text);
    if (!/^[1-9]\d*\.(?:0|[1-9]\d*(?:\.[1-9]\d*)*)$/.test(number) || statementDepth(number) > 6 || !isCompleteSuperAssertion(text) ||
      seen.has(number) || typeof statement.category !== "string" || !claimKinds.includes(category) ||
      !Array.isArray(statement.sources) || !statement.sources.length ||
      statement.sources.some(source => typeof source !== "string" || !validSourceChunkIds.has(source)) ||
      (claimLedger && (!ledgerClaim || statement.sources.some(source => !ledgerClaim.sourceChunkIds.includes(source))))) {
      throw new Error(`invalid canonical statement ${number || "(missing number)"}`);
    }
    seen.add(number);
    return { number, text, category, sources: Array.from(new Set(statement.sources)).sort() };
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
 * Deterministic assertion-only display. Every numbered node is an exact
 * source-backed declarative claim; non-assertive metadata remains audit-only.
 */
export function buildCanonicalSuperHierarchy(
  title: string,
  preservation: Preservation,
  validSourceChunkIds: ReadonlySet<string>,
  perCategoryCap = 80,
  organization?: readonly CanonicalSuperOrganizationNode[],
): { hierarchy: CanonicalSuperHierarchy; displayCoverage: Record<string, { total: number; displayed: number }> } {
  if (!Number.isSafeInteger(perCategoryCap) || perCategoryCap < 1) throw new Error("invalid display cap");
  const statements: CanonicalSuperStatement[] = [];
  const displayCoverage: Record<string, { total: number; displayed: number }> = {};
  const seenText = new Set<string>();
  const displayedClaims: PreservedSuperClaim[] = [];
  claimKinds.forEach(category => {
    const eligible = preservation.claims.filter(claim => claim.kind === category &&
      claim.sourceChunkIds.some(source => validSourceChunkIds.has(source)));
    const categoryClaims = eligible.filter(claim => {
      const key = claim.text.toLocaleLowerCase();
      if (seenText.has(key)) return false;
      seenText.add(key);
      return true;
    }).slice(0, perCategoryCap);
    displayCoverage[category] = { total: eligible.length, displayed: categoryClaims.length };
    displayedClaims.push(...categoryClaims);
  });
  const claimsByText = new Map(displayedClaims.map(claim => [claim.text, claim]));
  const ordered = organization
    ? organization.map(node => {
      const claim = claimsByText.get(node.text);
      if (!claim) throw new Error(`organization contains an unknown claim: ${node.text}`);
      return { node, claim };
    })
    : displayedClaims.map(claim => ({ node: { text: claim.text, parentText: null }, claim }));
  if (ordered.length !== displayedClaims.length || new Set(ordered.map(item => item.node.text)).size !== displayedClaims.length) {
    throw new Error("organization must contain every displayed claim exactly once");
  }
  const numberByText = new Map<string, string>();
  const childCount = new Map<string, number>();
  let rootCount = 0;
  for (const { node, claim } of ordered) {
    let number: string;
    if (node.parentText === null) {
      number = `${++rootCount}.0`;
    } else {
      const parentNumber = numberByText.get(node.parentText);
      if (!parentNumber) throw new Error(`organization parent must precede child: ${node.text}`);
      if (statementDepth(parentNumber) >= 6) throw new Error(`organization exceeds six levels: ${node.text}`);
      const nextChild = (childCount.get(node.parentText) || 0) + 1;
      childCount.set(node.parentText, nextChild);
      number = parentNumber.endsWith(".0")
        ? `${parentNumber.slice(0, -2)}.${nextChild}`
        : `${parentNumber}.${nextChild}`;
    }
    numberByText.set(node.text, number);
    statements.push({
      number, text: claim.text, category: claim.kind,
      sources: claim.sourceChunkIds.filter(source => validSourceChunkIds.has(source)),
    });
  }
  displayCoverage.terms = { total: preservation.terms.length, displayed: 0 };
  displayCoverage.entities = { total: preservation.entities.length, displayed: 0 };
  const displayedSources = new Set(statements.flatMap(statement => statement.sources));
  displayCoverage.sourceChunkIds = { total: preservation.sourceChunkIds.length, displayed: displayedSources.size };
  const hierarchy = validateCanonicalSuperHierarchy({ title, statements }, validSourceChunkIds, preservation.claims);
  return { hierarchy, displayCoverage };
}