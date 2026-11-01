import assert from "node:assert/strict";
import {
  buildCanonicalSuperHierarchy,
  canonicalSuperChunkSelection,
  chunkSuperSource,
  isCompleteSuperAssertion,
  mechanicalSixLevels,
  preservationClosure,
  superSha256,
  validateCanonicalSuperHierarchy,
  validateChunkCoverage,
  validateMechanicalSuperLevels,
} from "./helpers";
import {
  DEFAULT_REWRITE_INSTRUCTIONS,
  buildRewriteCoherenceMap,
  estimateSuperModelCalls,
  formatRewriteSections,
  hasDanglingVisualReference,
  isValidSuperWorkspaceToken,
  normalizeRewriteInstructions,
  normalizePositionsOutput,
  formatPositionsSections,
  positionsCheckpointHash,
  conciseRewritePlan,
  buildConciseRewriteInstructions,
  estimateSourcePageCount,
  rewriteLengthRatio,
  podcastRetryDelaySeconds,
  parseRewriteStyleProfile,
  rewriteCheckpointHash,
  selectRewriteContentEvidence,
  sanitizeRewriteMarkdown,
  sectionCooldownSeconds,
  selectedPodcastText,
} from "./tractatus";
import { partitionPodcastEpisodes } from "../services/podcastService";

assert.equal(isValidSuperWorkspaceToken("a".repeat(64)), true);
assert.equal(isValidSuperWorkspaceToken("a".repeat(63)), false);
assert.equal(isValidSuperWorkspaceToken("z".repeat(64)), false);
assert.equal(estimateSourcePageCount(1), 1);
assert.equal(estimateSourcePageCount(2500), 5);
assert.deepEqual(conciseRewritePlan(49), {
  pageCount: 49, compressionFactor: 5, targetPages: 10, targetPercent: 20,
});
assert.deepEqual(conciseRewritePlan(50), {
  pageCount: 50, compressionFactor: 10, targetPages: 5, targetPercent: 10,
});
assert.deepEqual(conciseRewritePlan(200), {
  pageCount: 200, compressionFactor: 10, targetPages: 20, targetPercent: 10,
});
assert.deepEqual(conciseRewritePlan(201), {
  pageCount: 201, compressionFactor: 20, targetPages: 10, targetPercent: 5,
});
assert.throws(() => conciseRewritePlan(0), /positive whole-number/);
const conciseInstructions = buildConciseRewriteInstructions(10, "Keep the terminology.");
assert.equal(rewriteLengthRatio(conciseInstructions), 0.1);
assert.match(conciseInstructions, /complete source book, not a general summary/);
assert.match(conciseInstructions, /Additional user directions/);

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
const rewriteEvidence = selectRewriteContentEvidence(
  "A target discusses rainfall and crop yield.",
  "Compare the empirical support.",
  [
    { id: "later", ordinal: 8, content: "Rainfall measurements support higher crop yield.", contentHash: "b".repeat(64) },
    { id: "early", ordinal: 2, content: "The empirical baseline records rainfall.", contentHash: "a".repeat(64) },
    { id: "other", ordinal: 4, content: "Unrelated material about sculpture.", contentHash: "c".repeat(64) },
  ],
  2,
);
assert.deepEqual(rewriteEvidence.map(item => item.ordinal), [2, 8], "evidence is relevant, bounded, and returned in source order");
const truncatedEvidence = selectRewriteContentEvidence("oversized evidence", "compare", [{
  id: "large", ordinal: 1, content: "x".repeat(30), contentHash: superSha256("x".repeat(30)),
}], 1, 12);
assert.equal(truncatedEvidence[0].content.length, 12);
assert.equal(truncatedEvidence[0].excerptEnd, 12);
assert.equal(truncatedEvidence[0].excerptHash, superSha256("x".repeat(12)));
assert.notEqual(
  rewriteCheckpointHash("content-hash", "A", "", "", "", "d".repeat(64)),
  rewriteCheckpointHash("content-hash", "A", "", "", "", "e".repeat(64)),
  "content evidence identity must change checkpoint hashes",
);
assert.deepEqual(parseRewriteStyleProfile(JSON.stringify({
  diction: "formal", syntax: "short-direct", rhythm: "measured", tone: "analytical",
  paragraphStructure: "compact", rhetoricalTendencies: ["qualification", "contrast"],
})).tone, "analytical");
assert.deepEqual(parseRewriteStyleProfile(`\`\`\`json
{"diction":"formal","syntax":"short-direct","rhythm":"measured","tone":"analytical","paragraphStructure":"compact","rhetoricalTendencies":["qualification","contrast"]}
\`\`\``).rhetoricalTendencies, ["qualification", "contrast"]);
assert.throws(() => parseRewriteStyleProfile(`Profile:
\`\`\`json
{"diction":"formal","syntax":"short-direct","rhythm":"measured","tone":"analytical","paragraphStructure":"compact","rhetoricalTendencies":[]}
\`\`\``), /malformed/);
assert.throws(() => parseRewriteStyleProfile(JSON.stringify({
  diction: "quote \"this\"", syntax: "short-direct", rhythm: "measured", tone: "analytical",
  paragraphStructure: "compact", rhetoricalTendencies: [],
})), /disallowed/);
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
assert.deepEqual([1, 2, 3, 4, 5].map(podcastRetryDelaySeconds), [5, 15, 30, 60, 60]);

assert.equal(normalizeRewriteInstructions(" \r\n "), DEFAULT_REWRITE_INSTRUCTIONS);
assert.equal(normalizeRewriteInstructions("  Make this concise.\r\nKeep examples.  "), "Make this concise.\nKeep examples.");
assert.equal(
  rewriteCheckpointHash("content-hash", ""),
  rewriteCheckpointHash("content-hash", DEFAULT_REWRITE_INSTRUCTIONS),
  "blank instructions must hash as the exact default intent",
);
assert.notEqual(rewriteCheckpointHash("content-hash", "A"), rewriteCheckpointHash("content-hash", "B"));
assert.notEqual(
  rewriteCheckpointHash("content-hash", "A"),
  rewriteCheckpointHash("content-hash", "A", "b".repeat(64), "super-rewrite-style-v1", "d".repeat(64)),
  "adding a style snapshot must change the checkpoint identity",
);
assert.notEqual(
  rewriteCheckpointHash("content-hash", "A", "b".repeat(64), "super-rewrite-style-v1", "d".repeat(64)),
  rewriteCheckpointHash("content-hash", "A", "c".repeat(64), "super-rewrite-style-v1", "d".repeat(64)),
  "different style samples must have different checkpoint identities",
);
assert.throws(
  () => rewriteCheckpointHash("content-hash", "A", "not-a-hash", "super-rewrite-style-v1", "d".repeat(64)),
  /style hash or version is invalid/,
);
assert.throws(
  () => rewriteCheckpointHash("content-hash", "A", "b".repeat(64), "stale-style-version", "d".repeat(64)),
  /style hash or version is invalid/,
);
assert.equal(rewriteLengthRatio("Rewrite the paper making it one third the length."), 1 / 3);
assert.equal(rewriteLengthRatio("Condense this to 1/3 of the original length."), 1 / 3);
assert.equal(rewriteLengthRatio("Make it 50 percent of the original length."), 0.5);
assert.equal(rewriteLengthRatio("Improve clarity without shortening it."), null);
assert.equal(hasDanglingVisualReference("As shown in Figure 2, the effect increases."), true);
assert.equal(hasDanglingVisualReference("Consult the diagram below for the causal sequence."), true);
assert.equal(hasDanglingVisualReference("The effect increases because pressure raises the reaction rate."), false);
const coherenceMap = buildRewriteCoherenceMap([
  { ordinal: 0, content: "The opening establishes the central claim and terminology." },
  { ordinal: 1, content: "The conclusion returns to the claim and states its consequence." },
], 160);
assert.match(coherenceMap, /Section 1/);
assert.match(coherenceMap, /Section 2/);
assert.ok(coherenceMap.length <= 160);
assert.equal(
  sanitizeRewriteMarkdown("```markdown\n# Heading\n\nCareful **prose** remains.\n```"),
  "# Heading\n\nCareful **prose** remains.",
);
assert.equal(sanitizeRewriteMarkdown("Before<script>alert(1)</script> after"), "Before after");
assert.equal(formatRewriteSections([
  { rewritten_text: "Second ordinal in query output" },
  { rewritten_text: "Third paragraph\ncontinues" },
]), "Second ordinal in query output\n\nThird paragraph\ncontinues");
assert.equal(normalizePositionsOutput(
  "```text\n# Positions\n1. Arendt | Power arises when people act together. | political power\n- Hobbes | “covenants, without the sword, are but words” | sovereignty\ninvalid | extra | pipe | field\n```",
), "Arendt | Power arises when people act together. | political power\nHobbes | “covenants, without the sword, are but words” | sovereignty");
assert.equal(formatPositionsSections([
  { positions_text: "" },
  { positions_text: "A | First claim. | opening\nA | Shared claim. | topic" },
  { positions_text: "A | Shared claim. | topic\nB | Later claim. | conclusion" },
]), "1. A | First claim. | opening\n2. A | Shared claim. | topic\n3. B | Later claim. | conclusion");
assert.equal(normalizePositionsOutput("NO POSITIONS"), "");
assert.equal(formatPositionsSections([{ positions_text: "" }]), "No positions found in the selected sections.");
assert.throws(() => normalizePositionsOutput("# Positions\nNo pipes here"), /no valid positions/);
assert.equal(positionsCheckpointHash("same"), positionsCheckpointHash("same"));
assert.notEqual(positionsCheckpointHash("same"), positionsCheckpointHash("different"));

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
assert.equal(isCompleteSuperAssertion("There are eight assertions in the source."), false);
assert.equal(isCompleteSuperAssertion("This analysis preserves 24 claims and six terms."), false);
assert.equal(isCompleteSuperAssertion("An inventory of 24 claims is provided."), false);
assert.equal(isCompleteSuperAssertion("Assertions are grouped into six categories."), false);
assert.equal(isCompleteSuperAssertion("It provides a summary of the topic."), false);
assert.equal(isCompleteSuperAssertion("This presents the following concepts."), false);
assert.equal(isCompleteSuperAssertion("This process necessarily involves a physical interaction with the observed system."), true);
assert.equal(isCompleteSuperAssertion("It is said that physiological identity entails psychological identity."), true);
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
const built = buildCanonicalSuperHierarchy("Invariant test", preservation, validSources, 80, [
  { text: "Knowledge requires rational justification.", parentText: null },
  { text: "Indirect knowledge depends upon inference.", parentText: "Knowledge requires rational justification." },
  { text: "Natural laws support predictions about future events.", parentText: null },
  { text: "The counterfactual account of causation is false.", parentText: "Natural laws support predictions about future events." },
  { text: "Determinism conflicts with unrestricted freedom of choice.", parentText: "Natural laws support predictions about future events." },
]);
assert.ok(built.hierarchy.statements.every(statement =>
  ["assertions", "rejects", "assumptions", "conflicts"].includes(statement.category) &&
  !/preserved|^Terms|^Entities/i.test(statement.text),
));
assert.equal(built.hierarchy.statements.some(statement => statement.text === "Term T" || statement.text === "Entity E"), false);
assert.equal(built.displayCoverage.terms.displayed, 0);
assert.equal(built.displayCoverage.entities.displayed, 0);
assert.equal(built.hierarchy.statements.find(statement => statement.text === "Indirect knowledge depends upon inference.")?.number, "1.1");
assert.equal(built.hierarchy.statements.find(statement => statement.text === "Natural laws support predictions about future events.")?.number, "2.0");
assert.equal(built.hierarchy.statements.find(statement => statement.text === "The counterfactual account of causation is false.")?.number, "2.1");
assert.equal(built.hierarchy.statements.find(statement => statement.text === "Determinism conflicts with unrestricted freedom of choice.")?.number, "2.2");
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
const reordered = buildCanonicalSuperHierarchy("Semantic reorder", preservation, validSources, 80, [
  { text: "Natural laws support predictions about future events.", parentText: null },
  { text: "Determinism conflicts with unrestricted freedom of choice.", parentText: "Natural laws support predictions about future events." },
  { text: "Knowledge requires rational justification.", parentText: null },
  { text: "Indirect knowledge depends upon inference.", parentText: "Knowledge requires rational justification." },
  { text: "The counterfactual account of causation is false.", parentText: "Natural laws support predictions about future events." },
]);
assert.deepEqual(
  reordered.hierarchy.statements.filter(statement => statement.number.endsWith(".0")).map(statement => statement.text),
  ["Natural laws support predictions about future events.", "Knowledge requires rational justification."],
);
assert.equal(
  reordered.hierarchy.statements.find(statement => statement.text === "The counterfactual account of causation is false.")?.number,
  "1.2",
);

const deepPreservation = preservationClosure([{
  assertions: [
    "Reasoning requires premises that support conclusions.",
    "Valid premises can support intermediate conclusions.",
    "Intermediate conclusions can become premises in later reasoning.",
    "Later reasoning can establish increasingly specific consequences.",
    "Specific consequences can determine practical choices.",
    "Practical choices can produce observable outcomes.",
  ],
  rejects: ["The claim that reasoning has no structure is false."],
  sourceChunkIds: ["chunk-deep"],
}]);
const deepTexts = deepPreservation.assertions;
const deepBuilt = buildCanonicalSuperHierarchy(
  "Deep hierarchy",
  deepPreservation,
  new Set(["chunk-deep"]),
  80,
  [
    ...deepTexts.map((text, index) => ({ text, parentText: index === 0 ? null : deepTexts[index - 1] })),
    { text: deepPreservation.rejects[0], parentText: null },
  ],
);
assert.deepEqual(deepBuilt.hierarchy.statements.map(statement => statement.number), [
  "1.0", "1.1", "1.1.1", "1.1.1.1", "1.1.1.1.1", "1.1.1.1.1.1", "2.0",
]);
const deepLevels = mechanicalSixLevels(deepBuilt.hierarchy.statements);
assert.equal(deepLevels[4].statements.some((statement: any) => statement.number === "1.1.1.1.1.1"), false);
assert.equal(deepLevels[5].statements.some((statement: any) => statement.number === "1.1.1.1.1.1"), true);

const standard = verifyScale("alpha", 2_000_000);
const longToken = verifyScale("abcdefghijklmnopqrstuvwxyz0123456789", 2_000_000);
assert.ok(longToken.characters > 50_000_000, "long-token fixture must guard the former character ceiling");

await import("./partialTree.integration.test");
await import("./rewrite.integration.test");
await import("./positions.integration.test");

console.log(JSON.stringify({ paragraphChunks: paragraphChunks.length, standard, longToken, levels: levels.map(level => level.statements.length) }));