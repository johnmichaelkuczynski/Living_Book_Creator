import assert from "node:assert/strict";
import {
  buildCanonicalSuperHierarchy,
  canonicalSuperChunkSelection,
  chunkSuperSource,
  isCompleteSuperAssertion,
  mechanicalSixLevels,
  preservationClosure,
  validateCanonicalSuperHierarchy,
  validateChunkCoverage,
  validateMechanicalSuperLevels,
} from "./helpers";
import { estimateSuperModelCalls, isValidSuperWorkspaceToken, sectionCooldownSeconds, selectedPodcastText } from "./tractatus";
import { partitionPodcastEpisodes } from "../services/podcastService";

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

const podcastWords = Array.from({ length: 5001 }, (_, index) => `word-${index + 1}`);
const podcastEpisodes = partitionPodcastEpisodes(podcastWords.join("\n "));
assert.deepEqual(podcastEpisodes.map(episode => episode.wordCount), [2500, 2500, 1]);
assert.equal(podcastEpisodes[0].text.split(/\s+/).at(-1), "word-2500");
assert.equal(podcastEpisodes[1].text.split(/\s+/)[0], "word-2501");
assert.equal(podcastEpisodes.flatMap(episode => episode.text.split(/\s+/)).join(" "), podcastWords.join(" "));
assert.deepEqual(partitionPodcastEpisodes(podcastWords.slice(0, 2500).join(" ")).map(episode => episode.wordCount), [2500]);

const overlappedWords = Array.from({ length: 4000 }, (_, index) => `source-${index + 1}`);
const overlappedSource = overlappedWords.join(" ");
const secondStart = overlappedSource.indexOf("source-1901");
const selectedPodcastSource = selectedPodcastText(overlappedSource, [
  { start_offset: 0, end_offset: overlappedSource.indexOf("source-2001") - 1 },
  { start_offset: secondStart, end_offset: overlappedSource.length },
]);
assert.deepEqual(
  partitionPodcastEpisodes(selectedPodcastSource).map(episode => episode.wordCount),
  [2500, 1500],
);
assert.equal(sectionCooldownSeconds(9), 0);
assert.equal(sectionCooldownSeconds(10), 30);
assert.equal(sectionCooldownSeconds(20), 60);
assert.equal(sectionCooldownSeconds(30), 30);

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
    assertions: ["Knowledge requires rational justification."],
    rejects: ["The counterfactual account of causation is false."],
    assumptions: ["Natural laws support predictions about future events."],
    terms: ["Term T"],
    entities: ["Entity E"],
    conflicts: ["Determinism conflicts with unrestricted freedom of choice."],
    sourceChunkIds: ["chunk-1"],
  },
  {
    assertions: ["Knowledge requires rational justification.", "Indirect knowledge depends upon inference."],
    rejects: ["The counterfactual account of causation is false."],
    sourceChunkIds: ["chunk-2"],
  },
]);
assert.deepEqual(preservation.assertions, ["Indirect knowledge depends upon inference.", "Knowledge requires rational justification."]);
assert.deepEqual(preservation.sourceChunkIds, ["chunk-1", "chunk-2"]);
assert.equal(isCompleteSuperAssertion("Justified true belief."), false);
assert.equal(isCompleteSuperAssertion("Overview of the source document."), false);
assert.equal(isCompleteSuperAssertion("This section contains the following concepts."), false);
assert.equal(isCompleteSuperAssertion("Chapter one contains many topics."), false);
assert.equal(isCompleteSuperAssertion("The paper explains the theory."), false);
assert.equal(isCompleteSuperAssertion("The argument contains several claims."), false);
assert.equal(isCompleteSuperAssertion("It provides a summary of the topic."), false);
assert.equal(isCompleteSuperAssertion("This presents the following concepts."), false);
assert.equal(isCompleteSuperAssertion("Knowledge requires rational justification."), true);
const aggregateClosure = preservationClosure([{
  assertions: preservation.assertions,
  rejects: preservation.rejects,
  assumptions: preservation.assumptions,
  terms: preservation.terms,
  entities: preservation.entities,
  conflicts: preservation.conflicts,
  sourceChunkIds: preservation.sourceChunkIds,
  claims: preservation.claims,
}]);
assert.deepEqual(
  aggregateClosure.claims.find(claim => claim.text === "Indirect knowledge depends upon inference.")?.sourceChunkIds,
  ["chunk-2"],
);

const validSources = new Set(preservation.sourceChunkIds);
const built = buildCanonicalSuperHierarchy("Invariant test", preservation, validSources);
assert.ok(built.hierarchy.statements.every(statement =>
  ["assertions", "rejects", "assumptions", "conflicts"].includes(statement.category) &&
  !/preserved|^Terms|^Entities/i.test(statement.text),
));
assert.equal(built.hierarchy.statements.some(statement => statement.text === "Term T" || statement.text === "Entity E"), false);
assert.equal(built.displayCoverage.terms.displayed, 0);
assert.equal(built.displayCoverage.entities.displayed, 0);
assert.deepEqual(
  built.hierarchy.statements.find(statement => statement.text === "Indirect knowledge depends upon inference.")?.sources,
  ["chunk-2"],
);
assert.throws(() => validateCanonicalSuperHierarchy({
  title: "Bad category inventory",
  statements: [{ number: "1.0", text: "Assertions (18 preserved).", category: "assertions", sources: ["chunk-1"] }],
}, validSources), /invalid canonical statement/);
assert.throws(() => validateCanonicalSuperHierarchy({
  title: "Wrong provenance",
  statements: [{ number: "1.0", text: "Indirect knowledge depends upon inference.", category: "assertions", sources: ["chunk-1"] }],
}, validSources, preservation.claims), /invalid canonical statement/);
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