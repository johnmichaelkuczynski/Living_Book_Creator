import { chat } from "./openai";

export interface TractatusNode {
  number: string;
  statement: string;
}

export interface TractatusLevel {
  level: number;
  nodes: TractatusNode[];
}

export interface TractatusTree {
  title: string;
  levels: TractatusLevel[];
}

const ANTI_SYCOPHANCY_CLAUSES = `
- Preserve every explicit rejection, denial, defeat, negative result, and counterexample.
- Preserve every numerical value, date, proper name, citation, and quoted phrase exactly.
- Do not smooth over contradictions. State them explicitly.
- Do not replace the author's claims with stronger, weaker, or more conventional claims.
- Distinguish what the document asserts from objections it reports and positions it rejects.
`;

function parseTree(raw: string): TractatusTree {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("The model did not return a Tractatus Tree");
  const parsed = JSON.parse(match[0]) as TractatusTree;
  if (!parsed.title || !Array.isArray(parsed.levels) || parsed.levels.length === 0) {
    throw new Error("Invalid Tractatus Tree structure");
  }
  let priorNodes = new Map<string, string>();
  parsed.levels.forEach((level, index) => {
    if (level.level !== index + 1 || !Array.isArray(level.nodes)) {
      throw new Error("Invalid Tractatus Tree level");
    }
    const currentNodes = new Map<string, string>();
    level.nodes.forEach((node) => {
      if (!node.number || !node.statement) throw new Error("Invalid Tractatus Tree node");
      if (!/^\d+\.(?:0|[1-9]\d*(?:\.[1-9]\d*)*)$/.test(node.number)) {
        throw new Error(`Invalid Tractatus numbering: ${node.number}`);
      }
      if (index === 0 && !node.number.endsWith(".0")) {
        throw new Error(`Level 1 node must be a major proposition: ${node.number}`);
      }
      currentNodes.set(node.number, node.statement.trim());
    });
    // Deeper levels are cumulative by definition. Restore any omitted or altered parent.
    priorNodes.forEach((statement, number) => currentNodes.set(number, statement));
    currentNodes.forEach((_statement, number) => {
      if (number.endsWith(".0")) return;
      const parts = number.split(".");
      const parent = parts.length === 2
        ? `${parts[0]}.0`
        : parts.slice(0, -1).join(".");
      if (!currentNodes.has(parent)) {
        throw new Error(`Tractatus node ${number} has no parent ${parent}`);
      }
    });
    level.nodes = [...currentNodes.entries()]
      .sort(([a], [b]) => {
        const aParts = a.split(".").map(Number);
        const bParts = b.split(".").map(Number);
        for (let i = 0; i < Math.max(aParts.length, bParts.length); i++) {
          const difference = (aParts[i] ?? -1) - (bParts[i] ?? -1);
          if (difference) return difference;
        }
        return 0;
      })
      .map(([number, statement]) => ({ number, statement }));
    priorNodes = currentNodes;
  });
  if (parsed.levels.length !== 6) throw new Error("Tractatus Tree must contain six levels");
  return parsed;
}

export async function generateTractatusTree(text: string): Promise<TractatusTree> {
  const source = text.slice(0, 60000);
  const system = `You are an exacting philosophical argument mapper. Create cumulative,
Wittgenstein-numbered Tractatus Trees from academic documents. Output valid JSON only.`;
  const prompt = `
Create a TRACTATUS TREE for the source document below.

The tree must reconstruct the document's actual argumentative structure, not merely summarize topics.

RULES:
1. Produce exactly six cumulative levels.
2. Level 1 contains only the document's major independent commitments, normally 3-12 statements.
3. Each deeper level repeats every node from the preceding level verbatim and adds genuine child elaborations.
4. Number nodes in Wittgensteinian form: 1.0, 1.1, 1.1.1, 1.1.1.1, and so on.
5. A child must explain, support, qualify, exemplify, object to, rebut, or derive from its parent.
6. Preserve the author's distinctions between assertions, reported objections, replies, assumptions, and conclusions.
7. Do not invent claims or force every branch to equal depth.
8. Statements must be complete, precise, standalone sentences.
9. Later levels must be strictly cumulative: no prior node may disappear or be paraphrased.
10. Use the smallest number of nodes needed for structural fidelity.

${ANTI_SYCOPHANCY_CLAUSES}

Return exactly this JSON shape, with no markdown or commentary:
{
  "title": "Concise document title",
  "levels": [
    {
      "level": 1,
      "nodes": [
        { "number": "1.0", "statement": "Complete statement." }
      ]
    }
  ]
}

SOURCE DOCUMENT:
${source}
`;

  const raw = await chat(system, prompt, { temperature: 0.2, max_tokens: 12000 });
  return parseTree(raw);
}