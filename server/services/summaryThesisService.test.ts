import assert from "node:assert/strict";
import { chat } from "./openai";
import { extractStatedConclusion, generateSummaryThesis } from "./summaryThesisService";

const sourceWords = Array.from({ length: 9000 }, (_, index) => `sourceword${index}`);
const markers = [
  ["OPENING_CLAIM_MARKER", "OPENING_SUPPORT_MARKER"],
  ["MIDDLE_CLAIM_MARKER", "MIDDLE_SUPPORT_MARKER"],
  ["ENDING_CLAIM_MARKER", "ENDING_SUPPORT_MARKER"],
];
for (let segment = 0; segment < markers.length; segment++) {
  sourceWords[segment * 3000 + 20] = markers[segment][0];
  sourceWords[segment * 3000 + 100] = markers[segment][1];
}
const source = sourceWords.join(" ");
const sentSourceSegments: string[] = [];

function detailedSummary(markerPair: string[]): string {
  return [
    `${markerPair[0]} establishes a concrete premise.`,
    `${markerPair[1]} supplies the distinct evidence for the next step.`,
    "The author connects these claims through an explicit sequence of reasoning rather than treating them as separate topics.",
    "The first point sets the condition that must be explained, while the second shows how the stated conclusion follows from that condition.",
    "This relationship matters to the section because it supports a specific part of the work's larger argument.",
    "The result is a source-specific account of what the author claims, why the claim is supported, and what follows from it.",
    "It preserves the distinction between the author's position and competing views, and it does not replace the reasoning with a list of subject labels.",
  ].join(" ");
}

const fakeCompletion: typeof chat = async (system, prompt) => {
  if (system.includes("source-specific academic summaries")) {
    const marker = "SOURCE SEGMENT JSON:\n";
    const segmentText = JSON.parse(prompt.slice(prompt.lastIndexOf(marker) + marker.length)) as string;
    sentSourceSegments.push(segmentText);
    const ordinal = Number(prompt.match(/source segment (\d+) of/i)?.[1]);
    const markerPair = markers[ordinal - 1];
    assert.ok(markerPair, `Unexpected source segment ${ordinal}`);
    return JSON.stringify({
      sectionTitle: `Chapter ${ordinal}`,
      centralClaim: `${markerPair[0]} and ${markerPair[1]} jointly establish a specific argumentative step in the source.`,
      summary: detailedSummary(markerPair),
      evidencePhrases: markerPair,
    });
  }

  if (system.includes("synthesize the author's central argument")) {
    const marker = "ALL CONSECUTIVE SOURCE ANALYSES:\n";
    const analyses = JSON.parse(prompt.slice(prompt.lastIndexOf(marker) + marker.length)) as {
      reports: Array<{ summary: string; evidencePhrases: string[] }>;
    };
    assert.equal(analyses.reports.length, 3);
    return JSON.stringify({
      thesis: "The work argues that OPENING_CLAIM_MARKER grounds its account of inference, while ENDING_CLAIM_MARKER completes the argument by explaining the conclusion reached from that starting point. Its reasoning connects specific claims across the source rather than merely listing related subjects. Each section contributes a distinct step to that connected position.",
      evidencePhrases: ["OPENING_CLAIM_MARKER", "ENDING_CLAIM_MARKER"],
    });
  }

  throw new Error(`Unexpected prompt type: ${system}`);
};

const result = await generateSummaryThesis(source, fakeCompletion);
assert.equal(sentSourceSegments.join(""), source);
for (const [first, second] of markers) {
  assert.ok(result.includes(first), `Missing source-specific detail ${first}`);
  assert.ok(result.includes(second), `Missing source-specific detail ${second}`);
}
assert.match(result, /Main Thesis:/);
assert.match(result, /Detailed Summary:/);
assert.match(result, /Chapter 3/);

const paraphraseSource = "All theoretical knowledge is inferential, but not all inferential knowledge is theoretical. Logical dependence is known through conceptual analysis rather than observation.";
const paraphraseEvidence = paraphraseSource.split(". ").map(sentence => sentence.replace(/\.$/, ""));
const paraphraseCompletion: typeof chat = async (system) => {
  if (system.includes("source-specific academic summaries")) {
    return JSON.stringify({
      sectionTitle: "Inference and conceptual relationships",
      centralClaim: "The author distinguishes theory-based understanding from other kinds of reasoning and conceptual analysis from observation.",
      summary: "The author separates reasoning that belongs to a theory from everyday conclusions drawn from experience. Conceptual relationships require reflection on propositions, whereas observing events identifies a different kind of dependence. Thus inference alone does not make knowledge theoretical.",
      evidencePhrases: paraphraseEvidence,
    });
  }
  return JSON.stringify({
    thesis: "The author's position is that understanding a theory involves inference, yet routine inferential beliefs need not constitute theoretical understanding. Conceptual relationships are established through analysis rather than by watching events.",
    evidencePhrases: paraphraseEvidence,
  });
};
const paraphrased = await generateSummaryThesis(paraphraseSource, paraphraseCompletion);
assert.ok(paraphrased.includes("Conceptual relationships require reflection"));

const sourceWithConclusion = `${"Detailed preceding argument. ".repeat(100)}\nConclusion of the present work\nScientific explanations recover continuous causal connections.\n\n[1] A footnote that must not replace the concluding argument.`;
assert.equal(extractStatedConclusion(sourceWithConclusion), "Scientific explanations recover continuous causal connections.");
assert.equal(extractStatedConclusion("A passage with no separate concluding section."), undefined);
let sawAuthorConclusion = false;
const conclusionCompletion: typeof chat = async (system, prompt) => {
  if (system.includes("source-specific academic summaries")) {
    return JSON.stringify({
      sectionTitle: "The full argument",
      centralClaim: "The source identifies continuous causal connections as the basis of scientific explanations.",
      summary: detailedSummary(["continuous causal connections", "scientific explanations"]),
    });
  }
  sawAuthorConclusion = prompt.includes("Scientific explanations recover continuous causal connections.");
  return JSON.stringify({
    thesis: "The author's central claim is that scientific explanations identify continuous causal connections rather than simply naming associated topics. The preceding argument supports this conclusion by treating the recovered connections as the basis of genuine explanatory knowledge.",
    conclusionSummary: "The stated conclusion ties explanation to continuity: an explanation must recover causal connections that make the events intelligible as parts of one connected process.",
  });
};
const conclusionResult = await generateSummaryThesis(sourceWithConclusion, conclusionCompletion);
assert.ok(sawAuthorConclusion);
assert.ok(conclusionResult.includes("The work's concluding argument"));

let failedSegmentAttempts = 0;
const failingCompletion: typeof chat = async (system, prompt) => {
  if (!system.includes("source-specific academic summaries")) throw new Error("Unexpected final thesis request");
  const ordinal = Number(prompt.match(/source segment (\d+) of/i)?.[1]);
  if (ordinal === 2) {
    failedSegmentAttempts++;
    return JSON.stringify({
      sectionTitle: "Chapter 2",
      centralClaim: "An incomplete response.",
      summary: "Only a generic topic label was returned.",
      evidencePhrases: [],
    });
  }
  const marker = "SOURCE SEGMENT JSON:\n";
  const segmentText = JSON.parse(prompt.slice(prompt.lastIndexOf(marker) + marker.length)) as string;
  const markerPair = markers[ordinal - 1];
  return JSON.stringify({
    sectionTitle: `Chapter ${ordinal}`,
    centralClaim: `${markerPair[0]} and ${markerPair[1]} establish a substantive argument in this source segment.`,
    summary: detailedSummary(markerPair),
    evidencePhrases: markerPair.filter(phrase => segmentText.includes(phrase)),
  });
};

await assert.rejects(
  generateSummaryThesis(source, failingCompletion),
  /could not complete source segment 2/,
);
assert.equal(failedSegmentAttempts, 2, "The service should retry once and then fail instead of returning a partial summary");
console.log("Summary + Thesis source coverage tests passed");
