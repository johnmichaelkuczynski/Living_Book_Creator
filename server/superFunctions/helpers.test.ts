import assert from "node:assert/strict";
import {
  buildCanonicalSuperHierarchy,
  canonicalSuperChunkSelection,
  chunkSuperSource,
  mechanicalSixLevels,
  preservationClosure,
  validateChunkCoverage,
  validateMechanicalSuperLevels,
} from "./helpers";
import { estimateSuperModelCalls, isValidSuperWorkspaceToken } from "./tractatus";

assert.equal(isValidSuperWorkspaceToken("a".repeat(64)), true);
assert.equal(isValidSuperWorkspaceToken("a".repeat(63)), false);
assert.equal(isValidSuperWorkspaceToken("z".repeat(64)), false);

const selected = canonicalSuperChunkSelection(
  ["chunk-5", "chunk-1", "chunk-3"],
  [
    { id: "chunk-5", ordinal: 5, wordCount: 500 },
    { id: "chunk-1", ordinal: 1, wordCount: 100 },
    { id: "chunk-3", ordinal: 3, wordCount: 300 },
  ],
);
assert.deepEqual(selected.map(chunk => chunk.id), ["chunk-1", "chunk-3", "chunk-5"]);
assert.equal(selected.reduce((total, chunk) => total + chunk.wordCount, 0), 900);
assert.ok(estimateSuperModelCalls(selected.length) < estimateSuperModelCalls(100));
assert.throws(
  () => canonicalSuperChunkSelection(["chunk-1", "chunk-1"], [{ id: "chunk-1", ordinal: 1, wordCount: 100 }]),
  /Selected sections are invalid/,
);
assert.throws(
  () => canonicalSuperChunkSelection(["chunk-1", "chunk-2"], [{ id: "chunk-1", ordinal: 1, wordCount: 100 }]),
  /Selected sections are invalid/,
);

function verifyScale(token: string, repeats: number) {
  const text = `${token} `.repeat(repeats).trim();
  const chunks = chunkSuperSource(text);
  assert.equal((text.match(/\S+/g) || []).length, repeats);
  assert.equal(validateChunkCoverage(text, chunks), true);
  assert.ok(chunks.length <= 2_000);
  assert.ok(estimateSuperModelCalls(chunks.length) <= 4_096);
  return { characters: text.length, chunks: chunks.length };
}

const paragraphSource = "First paragraph.\n\nSecond paragraph with more words.\nThird line.";
const paragraphChunks = chunkSuperSource(paragraphSource, 3, 30);
assert.equal(paragraphChunks.map(chunk => chunk.text).join(""), paragraphSource);
assert.equal(validateChunkCoverage(paragraphSource, paragraphChunks), true);

const preservation = preservationClosure([
  {
    assertions: ["Assertion A"],
    rejects: ["Rejection R"],
    assumptions: ["Assumption S"],
    terms: ["Term T"],
    entities: ["Entity E"],
    conflicts: ["Conflict C"],
    sourceChunkIds: ["chunk-1"],
  },
  {
    assertions: ["Assertion A", "Assertion B"],
    rejects: ["Rejection R"],
    sourceChunkIds: ["chunk-2"],
  },
]);
assert.deepEqual(preservation.assertions, ["Assertion A", "Assertion B"]);
assert.deepEqual(preservation.sourceChunkIds, ["chunk-1", "chunk-2"]);

const validSources = new Set(preservation.sourceChunkIds);
const built = buildCanonicalSuperHierarchy("Invariant test", preservation, validSources);
const levels = mechanicalSixLevels(built.hierarchy.statements);
assert.equal(validateMechanicalSuperLevels(built.hierarchy, levels), true);
assert.equal(levels.length, 6);
for (let index = 1; index < levels.length; index++) {
  const nextByNumber = new Map(
    (levels[index].statements as typeof built.hierarchy.statements).map(statement => [statement.number, statement]),
  );
  for (const statement of levels[index - 1].statements as typeof built.hierarchy.statements) {
    assert.deepEqual(nextByNumber.get(statement.number), statement);
  }
}

const standard = verifyScale("alpha", 2_000_000);
const longToken = verifyScale("abcdefghijklmnopqrstuvwxyz0123456789", 2_000_000);
assert.ok(longToken.characters > 50_000_000, "long-token fixture must guard the former character ceiling");

console.log(JSON.stringify({ paragraphChunks: paragraphChunks.length, standard, longToken, levels: levels.map(level => level.statements.length) }));