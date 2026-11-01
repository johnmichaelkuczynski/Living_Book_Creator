import assert from "node:assert/strict";
import { chat } from "./openai";
import { generateDetailedStrictOutline } from "./strictOutlineService";
import { generateTractatusTree } from "./tractatusTreeService";
import { generatePositionsWithQuotes, resolvePositionEvidence, sourceQuoteEvidence } from "./positionsQuotesService";

const source = `  ${Array.from({ length: 9200 }, (_, index) => `sourceword${index + 1}`).join(" ")} FINAL_BOOK_CLAIM\n`;
assert.ok(source.length > 70000);
const segmentFromPrompt = (prompt: string) => prompt.slice(prompt.indexOf("SOURCE SEGMENT:\n") + "SOURCE SEGMENT:\n".length);

const treeSegments: string[] = [];
const fakeTreeCompletion: typeof chat = async (_system, prompt) => {
  const segment = segmentFromPrompt(prompt);
  treeSegments.push(segment);
  return JSON.stringify({
    title: "Whole source test",
    statements: [
      { number: "1.0", text: `Source segment ${treeSegments.length} contains a governing claim.` },
      { number: "1.1", text: `The segment ends with ${segment.trim().split(/\s+/).at(-1)}.` },
      { number: "1.1.1", text: "A subordinate claim remains attached to its original parent." },
    ],
  });
};
const tree = await generateTractatusTree(source, fakeTreeCompletion);
assert.equal(treeSegments.join(""), source);
assert.equal(tree.coverage?.processedCharacters, source.length);
assert.equal(tree.coverage?.chunkCount, 3);
assert.deepEqual(tree.levels[0].statements.map(statement => statement.number), ["1.0", "2.0", "3.0"]);
assert.equal(tree.levels[5].statements.length, 9);
assert.ok(tree.levels[5].statements.some(statement => statement.text.includes("FINAL_BOOK_CLAIM")));
assert.ok(tree.levels[5].statements.some(statement => statement.number === "3.1.1"));

const outlineSegments: string[] = [];
const fakeOutlineCompletion: typeof chat = async (_system, prompt) => {
  if (!prompt.includes("SOURCE SEGMENT:\n")) return "The overview includes the beginning, middle, and final book claim.";
  const segment = segmentFromPrompt(prompt);
  outlineSegments.push(segment);
  return JSON.stringify({
    summary: `Segment ${outlineSegments.length} ends with ${segment.trim().split(/\s+/).at(-1)}.`,
    sections: [{
      title: `Source portion ${outlineSegments.length}`,
      description: "The author develops a specific claim and supports it with an example.",
      keyThemes: ["A source-specific concept"],
      subsections: [{
        title: "The supporting argument",
        description: "This subordinate argument explains why the claim follows.",
        points: [`Its final detail is ${segment.trim().split(/\s+/).at(-1)}.`],
      }],
    }],
  });
};
const outline = await generateDetailedStrictOutline(source, fakeOutlineCompletion);
assert.equal(outlineSegments.join(""), source);
assert.equal(outline.coverage?.processedCharacters, source.length);
assert.equal(outline.sections.length, 3);
assert.ok(outline.sections.at(-1)?.subsections?.[0].points[0].includes("FINAL_BOOK_CLAIM"));

const quoteSegments: string[] = [];
const fakeQuoteCompletion: typeof chat = async (_system, prompt) => {
  const evidence = JSON.parse(prompt.slice(prompt.indexOf("SOURCE EVIDENCE:\n") + "SOURCE EVIDENCE:\n".length)) as { id: string; text: string }[];
  quoteSegments.push(evidence.map(unit => unit.text).join(""));
  return JSON.stringify({
    positions: [{
      claim: `The final claim in source segment ${quoteSegments.length} is retained.`,
      quoteIds: [evidence.at(-1)?.id],
    }],
  });
};
const positions = await generatePositionsWithQuotes(source, fakeQuoteCompletion);
assert.equal(quoteSegments.join(""), source);
assert.ok(positions.includes("FINAL_BOOK_CLAIM"));
assert.throws(
  () => resolvePositionEvidence(JSON.stringify({ positions: [{ claim: "A claim", quoteIds: ["Q999999"] }] }), sourceQuoteEvidence(source)),
  /not present in the source/,
);
const originalPunctuation = 'A trader’s selfvaluation matters. Risk is "in place".\n';
const exactEvidence = sourceQuoteEvidence(originalPunctuation);
assert.equal(exactEvidence.map(unit => unit.text).join(""), originalPunctuation);
assert.deepEqual(resolvePositionEvidence(
  JSON.stringify({ positions: [{ claim: "Source spelling is retained.", quoteIds: [exactEvidence[1].id] }] }),
  exactEvidence,
)[0].quotes, ['Risk is "in place".']);

let failureCalls = 0;
await assert.rejects(
  generateTractatusTree(source, async () => {
    failureCalls++;
    if (failureCalls === 1) return JSON.stringify({ title: "Test", statements: [{ number: "1.0", text: "The first segment was analyzed." }] });
    return "{}";
  }),
  /invalid_shape/,
);
assert.equal(failureCalls, 3, "A failed later segment must fail the request rather than return the opening tree");

console.log("whole-document analysis coverage tests passed");
