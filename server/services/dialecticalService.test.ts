import assert from "node:assert/strict";
import { chat } from "./openai";
import { generateDialecticalAnalysis } from "./dialecticalService";

const openingStatement = "The author asserts that every event in nature has a cause that explains its occurrence.";
const endingStatement = "The author later asserts that at least one event in nature occurs without any cause whatsoever.";

function makeBlock(label: string, statement?: string): string {
  const words = Array.from({ length: 1980 }, (_, index) => `${label}_context_${index}`);
  if (statement) words[100] = statement;
  return words.join(" ");
}

const source = [makeBlock("opening", openingStatement), makeBlock("middle"), makeBlock("ending", endingStatement)].join("\n\n");
const suppliedSegments: string[] = [];

const fakeCompletion: typeof chat = async (system, prompt) => {
  if (system.includes("close, neutral textual analysis")) {
    const marker = "SOURCE EVIDENCE UNITS (ordered; each ID points to exact source text):\n";
    const evidence = JSON.parse(prompt.slice(prompt.lastIndexOf(marker) + marker.length).trim().split("\n")[0]) as { id: string; text: string }[];
    suppliedSegments.push(evidence.map(unit => unit.text).join(""));
    const ordinal = Number(prompt.match(/source segment (\d+) of/i)?.[1]);
    const statement = ordinal === 1 ? openingStatement : ordinal === 3 ? endingStatement : undefined;
    const quoteUnit = statement && evidence.find(unit => unit.text.includes(statement));
    assert.ok(!statement || quoteUnit, `Could not find exact test evidence for segment ${ordinal}`);
    return JSON.stringify({
      sectionTitle: ordinal === 1 ? "Causation" : ordinal === 3 ? "Final position" : "Intervening discussion",
      claims: quoteUnit ? [{
        holder: "The author",
        claim: ordinal === 1
          ? "The author asserts that every event in nature must have a cause that explains its occurrence."
          : "The author asserts that at least one event in nature occurs without any cause.",
        evidenceIds: [quoteUnit.id],
      }] : [],
      findings: [],
    });
  }

  if (system.includes("compare source-grounded claims across a complete text")) {
    const marker = "SOURCE-GROUNDED CLAIMS AND THEIR EXACT PASSAGES:\n";
    const registry = JSON.parse(prompt.slice(prompt.lastIndexOf(marker) + marker.length).trim().split("\n")[0]) as { id: string; sourceSegment: number; claim: string }[];
    assert.ok(registry.some(claim => claim.claim.includes("every event")));
    assert.ok(registry.some(claim => claim.claim.includes("without any cause")));
    return JSON.stringify({
      findings: [{
        type: "explicit contradiction",
        claimAId: "S1-C1",
        claimBId: "S3-C1",
        analysis: "The first claim says all events have causes, while the second allows an event under the same scope to have no cause; both cannot hold together.",
        resolution: "",
      }],
    });
  }

  if (system.includes("You audit proposed dialectical findings")) {
    const marker = "PROPOSED FINDINGS:\n";
    const findings = JSON.parse(prompt.slice(prompt.indexOf(marker) + marker.length).trim().split("\n")[0]);
    return JSON.stringify({ sectionTitle: "Causation across the source", findings: findings.map((finding: object) => ({
      ...finding,
      type: "explicit contradiction",
      analysis: "The first claim says all events have causes, while the second allows an event under the same scope to have no cause; both cannot hold together.",
      resolution: "",
      sharedProposition: "Every natural event has a cause.",
      entailmentA: "P", entailmentB: "not-P",
      sharedScope: "Natural events under the same conditions in both source sections.",
    })) });
  }

  throw new Error(`Unexpected prompt type: ${system}`);
};

const result = await generateDialecticalAnalysis(source, fakeCompletion);
assert.equal(suppliedSegments.join(""), source, "Every source character must be analyzed exactly once");
assert.match(result, /EXPLICIT CONTRADICTIONS/);
assert.ok(result.includes(openingStatement), "The first-side quotation must come from the exact source");
assert.ok(result.includes(endingStatement), "The opposing quotation must come from the exact source");
assert.match(result, /both cannot hold together/);

let failedSegmentAttempts = 0;
const failingCompletion: typeof chat = async (system, prompt) => {
  if (!system.includes("close, neutral textual analysis")) throw new Error("No global synthesis should follow a failed segment");
  const ordinal = Number(prompt.match(/source segment (\d+) of/i)?.[1]);
  if (ordinal === 2) {
    failedSegmentAttempts++;
    return JSON.stringify({
      sectionTitle: "Invalid report",
      claims: [],
      findings: [{
        type: "explicit contradiction",
        holder: "The author",
        claimA: "The first claim cannot be verified.",
        claimB: "The second claim cannot be verified either.",
        evidenceAIds: ["Q99999"],
        evidenceBIds: ["Q99998"],
        analysis: "These two claims have a descriptive relationship that the response does not explain.",
        resolution: "",
      }],
    });
  }
  return JSON.stringify({ sectionTitle: "Source passage", claims: [], findings: [] });
};

await assert.rejects(
  generateDialecticalAnalysis(`${source} ${source}`, failingCompletion),
  /could not complete source segment 2/,
);
assert.equal(failedSegmentAttempts, 2, "An invalid later segment must fail instead of presenting partial results");

let invalidGlobalAttempts = 0;
const invalidGlobalCompletion: typeof chat = async (system, prompt, options) => {
  if (system.includes("compare source-grounded claims")) {
    invalidGlobalAttempts++;
    return JSON.stringify({ findings: [{
      type: "explicit contradiction", claimAId: "S999-C1", claimBId: "S3-C1",
      analysis: "This invented source claim must never be accepted or passed on as a verified contradiction in the document.",
      resolution: "",
    }] });
  }
  return fakeCompletion(system, prompt, options);
};
await assert.rejects(generateDialecticalAnalysis(source, invalidGlobalCompletion), /could not compare claims across segments/);
assert.equal(invalidGlobalAttempts, 2, "An invalid final attempt must never escape validation");

const rejectionCompletion: typeof chat = async (system, prompt, options) => {
  if (system.includes("You audit proposed dialectical findings")) {
    return JSON.stringify({ sectionTitle: "Contextual assessment", claims: [], findings: [] });
  }
  return fakeCompletion(system, prompt, options);
};
const rejectedResult = await generateDialecticalAnalysis(source, rejectionCompletion);
assert.ok(rejectedResult.includes("No paired source passages supported"), "Contextually rejected candidates must not be presented as findings");
console.log("Dialectical source citation and completeness tests passed");
