import { chat } from "./openai";
import { generateStrictOutline } from "./strictOutlineService";

export interface TractatusStatement {
  number: string;
  text: string;
}

export interface TractatusLevel {
  level: number;
  statements: TractatusStatement[];
}

export interface TractatusTree {
  title: string;
  levels: TractatusLevel[];
}

function propositionDepth(number: string): number {
  const parts = number.split(".");
  return parts.length === 2 && parts[1] === "0" ? 1 : parts.length;
}

function compareNumbers(a: string, b: string): number {
  const left = a.split(".").map(Number);
  const right = b.split(".").map(Number);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const difference = (left[i] ?? -1) - (right[i] ?? -1);
    if (difference !== 0) return difference;
  }
  return 0;
}

function extractHierarchy(raw: string): { title: string; statements: TractatusStatement[] } {
  const match = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").match(/\{[\s\S]*\}/);
  if (!match) throw new Error("invalid_json");
  const result = JSON.parse(match[0]);
  if (!result || typeof result.title !== "string" || !Array.isArray(result.statements)) {
    throw new Error("invalid_shape");
  }

  const seen = new Set<string>();
  const statements: TractatusStatement[] = result.statements.map((item: any) => {
    const number = String(item?.number ?? "").trim();
    const text = String(item?.text ?? "").trim();
    if (!/^[1-9]\d*\.(?:0|[1-9]\d*(?:\.[1-9]\d*)*)$/.test(number) || !text || seen.has(number)) {
      throw new Error("invalid_statement");
    }
    seen.add(number);
    return { number, text };
  });

  if (statements.length === 0) throw new Error("empty_tree");
  for (const statement of statements) {
    const parts = statement.number.split(".");
    if (parts.length === 2 && parts[1] === "0") continue;
    const parent = parts.length === 2
      ? `${parts[0]}.0`
      : parts.slice(0, -1).join(".");
    if (!seen.has(parent)) throw new Error("missing_parent");
  }

  statements.sort((a, b) => compareNumbers(a.number, b.number));
  return { title: result.title.trim(), statements };
}

function buildLevels(title: string, statements: TractatusStatement[]): TractatusTree {
  return {
    title,
    levels: Array.from({ length: 6 }, (_, index) => ({
      level: index + 1,
      statements: statements.filter((statement) => propositionDepth(statement.number) <= index + 1),
    })),
  };
}

export async function generateTractatusTree(sourceText: string): Promise<TractatusTree> {
  const source = sourceText.slice(0, 70000);
  const outline = await generateStrictOutline(source);
  const system = `You convert documents into exhaustive Tractatus Trees. A Tractatus Tree is a
faithful hierarchy of the document's propositions, written as complete declarative sentences and
numbered by logical subordination. Output JSON only. Never add claims not present in the source.`;

  const instructions = `
Create the COMPLETE deepest Tractatus hierarchy for the source document.

The server will derive six cumulative display levels from this one hierarchy. Do not output levels
and do not repeat statements.

NUMBERING:
- Each independent foundational branch begins N.0: 1.0, 2.0, 3.0, and so on.
- Direct elaborations of N.0 are N.1, N.2, N.3, and so on.
- Further logical subordination appends another integer: N.1.1, N.1.1.1, etc.
- Every non-root statement must have its immediate parent in the output.
- Numbers describe logical dependence, not paragraph order alone.

FIDELITY:
- Reconstruct the whole document, not merely its central thesis.
- Preserve definitions, distinctions, premises, conclusions, objections, replies, examples,
  qualifications, counterexamples, and negative claims.
- Report an objection as an objection; do not attribute it to the author.
- Keep numerical values, names, technical terms, and causal/modal qualifications accurate.
- Use complete standalone propositions, concise enough to function as structural statements.
- For a substantial academic paper, be exhaustive. Use depth up to six display levels when the
  source contains that much logical detail. Do not invent detail merely to fill a level.

Return exactly:
{
  "title": "Document title",
  "statements": [
    { "number": "1.0", "text": "Foundational proposition." },
    { "number": "1.1", "text": "Direct elaboration." },
    { "number": "1.1.1", "text": "Further subordinate proposition." }
  ]
}

STRUCTURAL OUTLINE:
${JSON.stringify(outline)}

SOURCE DOCUMENT:
${source}
`;

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const prompt = attempt === 0
        ? instructions
        : `${instructions}\n\nYour previous response was structurally invalid. Regenerate it and strictly ensure that every numbered statement has its immediate parent and every root ends in .0.`;
      const raw = await chat(system, prompt, { temperature: 0.15, max_tokens: 14000 });
      const hierarchy = extractHierarchy(raw);
      return buildLevels(hierarchy.title, hierarchy.statements);
    } catch (error) {
      lastError = error;
      console.warn(`Tractatus hierarchy attempt ${attempt + 1} was invalid`);
    }
  }
  console.error("Unable to construct a valid Tractatus hierarchy", lastError);
  throw new Error("Unable to generate a complete Tractatus Tree. Please try again.");
}