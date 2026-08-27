import { strict as assert } from "node:assert";
import { chunkDocument, planHierarchy, selectSegmentIndexes } from "./chunker";
import { selectBudgetedEntries, skeletonToTree } from "./tractatusMemory";

/** Executable pure checks: npx tsx server/coherence/selfTest.ts */
export function runCoherenceSelfTest() {
  const input = Array.from({ length: 40 }, (_, i) => `Heading ${i}\n\n${"word ".repeat(30)}paragraph ${i}.\n\n`).join("");
  const chunks = chunkDocument(input);
  assert.equal(chunks.map(x => x.text).join(""), input, "chunking must preserve exact coverage");
  assert.equal(chunks[0].startOffset, 0); assert.equal(chunks.at(-1)?.endOffset, input.length);
  const direct = planHierarchy(1); assert.equal(direct.direct, true); assert.equal(direct.maxOrder, 0);
  const tree = planHierarchy(65); assert.equal(tree.direct, false); assert.ok(tree.maxOrder >= 1);
  assert.equal(tree.units.filter(x => x.order === 0).flatMap(x => x.segmentIndexes).sort((a, b) => a - b).join(","), Array.from({ length: 65 }, (_, i) => i).join(","));
  const tier0 = skeletonToTree({ thesis: "T", outline: [], keyTerms: [], commitmentLedger: { asserts: ["A"], rejects: ["R"], assumes: ["S"] }, entities: [] });
  assert.ok(Object.values(tier0).includes("REJECTS: R"), "Tier 0 must map every reject");
  const budgeted = selectBudgetedEntries({ "1.0": "ASSERTS: " + "x".repeat(100), "1.1": "REJECTS: never remove", "1.2": "CONFLICT_FLAG: A vs B" }, 10);
  assert.equal(budgeted.exceedsBudget, true); assert.ok(Object.values(budgeted.tree).every(x => !x.startsWith("ASSERTS:")));
  assert.deepEqual(selectSegmentIndexes(5, { fromSegment: 2, toSegment: 4 }), [1, 2, 3], "range scopes are 1-based and inclusive");
  return "coherence pure self-test passed";
}
if (process.argv[1]?.endsWith("selfTest.ts")) console.log(runCoherenceSelfTest());