import { and, asc, eq } from "drizzle-orm";
import { db } from "../db";
import { tractatusArchives, tractatusTiers } from "@shared/schema";
import { routeChat, type CoherenceChat, type CoherenceProvider } from "./providerRouter";

type MemoryMutationFence = (jobId: string, mutation: (tx: any) => Promise<any>) => Promise<any>;
const unfencedMutation: MemoryMutationFence = async (_jobId, mutation) => mutation(db);

export const ANTI_SYCOPHANCY_CLAUSES = `- Preserve every REJECTS entry verbatim. Do not soften, qualify, or
  convert a REJECTS into an OPEN.
- Preserve every numerical value, date, proper name, citation, and
  quoted phrase exactly as it appears.
- If two entries contradict, do not silently merge them. Emit a
  CONFLICT_FLAG entry that quotes both.
- Defeats, negative results, and counterexamples are load-bearing.
  They cost more to preserve than positive claims. Preserve them
  anyway.
- You are not being graded on smoothness, harmony, or readability.
  You are being graded on whether the tier you emit can be used to
  detect a hallucination two chunks from now.`;
export type Skeleton = { thesis: string; outline: string[]; keyTerms: Array<{ term: string; definition: string }>; commitmentLedger: { asserts: string[]; rejects: string[]; assumes: string[] }; entities: string[]; audienceParams?: string; rigorLevel?: string };
export type Tree = Record<string, string>;
const protectedEntry = (value: string) => /\b(REJECTS|CONFLICT_FLAG):/.test(value);
const flat = (tree: Tree) => Object.entries(tree).map(([key, value]) => `${key}: ${value}`).join("\n");
const threshold = (tier: number) => tier === 1 ? 150 : 150 + tier * 50;
const key = (tree: Tree) => `${Object.keys(tree).length + 1}.0`;

export function skeletonToTree(s: Skeleton): Tree {
  const tree: Tree = { "0.0": `ASSERTS: ${s.thesis}` }; let n = 1;
  for (const x of s.outline) tree[`0.${n++}`] = `ASSERTS: ${x}`;
  for (const x of s.keyTerms) tree[`0.${n++}`] = `KEY_TERM: "${x.term}" = ${x.definition}`;
  for (const x of s.commitmentLedger.asserts) tree[`0.${n++}`] = `ASSERTS: ${x}`;
  for (const x of s.commitmentLedger.rejects) tree[`0.${n++}`] = `REJECTS: ${x}`;
  for (const x of s.commitmentLedger.assumes) tree[`0.${n++}`] = `ASSUMES: ${x}`;
  for (const x of s.entities) tree[`0.${n++}`] = `ENTITY: ${x}`;
  return tree;
}
/** Pure budget selector, exported so invariant tests need no database/provider. */
export function selectBudgetedEntries(tree: Tree, budget: number) {
  const values = Object.entries(tree); const protectedValues = values.filter(([, v]) => protectedEntry(v));
  const normal = values.filter(([, v]) => !protectedEntry(v)).reverse();
  const chosen = [...protectedValues]; let used = protectedValues.reduce((n, [k, v]) => n + k.length + v.length + 3, 0);
  for (const item of normal) { const size = item[0].length + item[1].length + 3; if (used + size <= budget) { chosen.push(item); used += size; } }
  return { tree: Object.fromEntries(chosen), exceedsBudget: used > budget };
}
function enforceHardBudget(tree: Tree, budget: number) {
  const ordered = [
    ...Object.entries(tree).filter(([, value]) => protectedEntry(value)),
    ...Object.entries(tree).filter(([, value]) => !protectedEntry(value)).reverse(),
  ];
  const chosen: Array<[string, string]> = []; let used = 0;
  for (const entry of ordered) {
    const size = entry[0].length + entry[1].length + 3;
    if (used + size <= budget) { chosen.push(entry); used += size; }
  }
  return {
    tree: Object.fromEntries(chosen),
    omittedProtected: ordered.filter((entry) => protectedEntry(entry[1]) && !chosen.includes(entry)).length,
  };
}
function entries(delta: unknown): string[] {
  if (typeof delta === "string") return delta.split("\n").filter(Boolean);
  if (Array.isArray(delta)) return delta.map(String);
  if (delta && typeof delta === "object") return Object.entries(delta as Record<string, unknown>).flatMap(([tag, values]) =>
    (Array.isArray(values) ? values : [values]).map(value => `${tag.toUpperCase()}: ${String(value)}`));
  return [];
}
function parseTree(raw: string): Tree | null {
  const cleaned = raw.replace(/```(?:json)?/gi, "").trim();
  const object = cleaned.match(/\{[\s\S]*\}/)?.[0];
  try { const parsed = JSON.parse(object ?? cleaned); return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Tree : null; } catch { return null; }
}

export class TractatusMemory {
  constructor(
    private provider: CoherenceProvider = "openai",
    private warn: (message: string) => void = () => {},
    private mutate: MemoryMutationFence = unfencedMutation,
    private chat: CoherenceChat = routeChat,
  ) {}
  async skeletonToTier0(skeleton: Skeleton, jobId: string, jobType: string) {
    const existing = await this.get(jobId, jobType, 0);
    if (existing) return existing; // immutable: never overwrite
    const tree = skeletonToTree(skeleton);
    const [created] = await this.mutate(jobId, tx =>
      tx.insert(tractatusTiers).values({ jobId, jobType, tier: 0, tree, nodeCount: Object.keys(tree).length }).onConflictDoNothing().returning(),
    );
    if (!created) return this.get(jobId, jobType, 0);
    return created;
  }
  async updateLiveTier(jobId: string, jobType: string, delta: unknown) {
    let live = await this.get(jobId, jobType, 1);
    if (!live) {
      [live] = await this.mutate(jobId, tx =>
        tx.insert(tractatusTiers).values({ jobId, jobType, tier: 1, tree: {}, nodeCount: 0 }).onConflictDoNothing().returning(),
      );
      if (!live) live = await this.get(jobId, jobType, 1);
    }
    if (!live) throw new Error("Live coherence memory could not be initialized.");
    const tree = { ...(live.tree as Tree) };
    for (const line of entries(delta)) tree[key(tree)] = line;
    await this.mutate(jobId, tx =>
      tx.update(tractatusTiers).set({ tree, nodeCount: Object.keys(tree).length, lastUpdate: new Date() }).where(eq(tractatusTiers.id, live.id)),
    );
    const compressed = Object.keys(tree).length >= threshold(1);
    if (compressed) await this.compressTier(jobId, jobType, 1);
    return { nodeCount: Object.keys(tree).length, compressed };
  }
  async compressTier(jobId: string, jobType: string, sourceTier: number) {
    if (sourceTier === 0) throw new Error("Tier 0 is immutable and cannot be compressed.");
    const source = await this.get(jobId, jobType, sourceTier);
    if (!source || source.nodeCount < threshold(sourceTier)) return false;
    await this.mutate(jobId, tx =>
      tx.insert(tractatusArchives).values({ jobId, jobType, tier: sourceTier, treeSnapshot: source.tree as Tree, nodeCountAtSnapshot: source.nodeCount, reason: "pre_compression" }),
    );
    const system = "You compress factual coherence memory. Return a JSON object of at most 80 flat tree nodes, no prose.";
    const prompt = `${ANTI_SYCOPHANCY_CLAUSES}\n\nMEMORY:\n${flat(source.tree as Tree)}`;
    let compressed: Tree | null;
    try { compressed = parseTree(await this.chat(this.provider, system, prompt, 8192)); }
    catch { compressed = null; }
    if (!compressed) {
      try { compressed = parseTree(await this.chat(this.provider, system, "Return JSON only:\n" + prompt, 8192)); }
      catch { compressed = null; }
    }
    if (!compressed) throw new Error("Memory compression failed twice; archived snapshot retained and live tier left unchanged.");
    // Model output cannot discard protected source entries.
    for (const value of Object.values(source.tree as Tree).filter(protectedEntry)) if (!Object.values(compressed).includes(value)) compressed[key(compressed)] = value;
    let higher = await this.get(jobId, jobType, sourceTier + 1);
    const merged = { ...(higher?.tree as Tree ?? {}) };
    for (const value of Object.values(compressed)) merged[key(merged)] = value;
    if (higher) await this.mutate(jobId, tx =>
      tx.update(tractatusTiers).set({ tree: merged, nodeCount: Object.keys(merged).length, lastUpdate: new Date() }).where(eq(tractatusTiers.id, higher.id)),
    );
    else [higher] = await this.mutate(jobId, tx =>
      tx.insert(tractatusTiers).values({ jobId, jobType, tier: sourceTier + 1, tree: merged, nodeCount: Object.keys(merged).length, parentTierId: source.id }).onConflictDoNothing().returning(),
    );
    const retained = Object.entries(source.tree as Tree).slice(-30);
    await this.mutate(jobId, tx =>
      tx.update(tractatusTiers).set({ tree: Object.fromEntries(retained), nodeCount: retained.length, compressionCount: source.compressionCount + 1, lastUpdate: new Date() }).where(eq(tractatusTiers.id, source.id)),
    );
    if (Object.keys(merged).length >= threshold(sourceTier + 1)) await this.compressTier(jobId, jobType, sourceTier + 1);
    return true;
  }
  async loadAllTiers(jobId: string, jobType: string) {
    return db.select().from(tractatusTiers).where(and(eq(tractatusTiers.jobId, jobId), eq(tractatusTiers.jobType, jobType))).orderBy(asc(tractatusTiers.tier));
  }
  async buildTieredPromptContext(jobId: string, jobType: string) {
    const tiers = await this.loadAllTiers(jobId, jobType); const budgets = new Map([[0, 5500], [1, 4500], [2, 2300]]);
    let deep = 1200; const parts: string[] = [];
    for (const tier of tiers) {
      const budget = budgets.get(tier.tier) ?? deep; if (tier.tier >= 3) deep = 0;
      const selected = selectBudgetedEntries(tier.tree as Tree, budget);
      if (selected.exceedsBudget) this.warn(`Tractatus tier ${tier.tier} exceeds its budget to preserve REJECTS/CONFLICT_FLAG entries.`);
      const bounded = enforceHardBudget(selected.tree, budget);
      const pagingNotice = bounded.omittedProtected ? `\n[${bounded.omittedProtected} additional protected entries are carried losslessly through paged synthesis.]` : "";
      parts.push(`TIER ${tier.tier}\n${flat(bounded.tree)}${pagingNotice}`);
    }
    return parts.join("\n\n");
  }
  async buildProtectedPages(jobId: string, jobType: string, pageBudget = 5000) {
    const tiers = await this.loadAllTiers(jobId, jobType);
    const rows = tiers.flatMap(tier => Object.entries(tier.tree as Tree)
      .filter(([, value]) => protectedEntry(value))
      .map(([key, value]) => `TIER ${tier.tier}:${key}: ${value}`));
    const pages: string[] = []; let page = "";
    for (const row of rows) {
      if (row.length > pageBudget) throw new Error("A protected commitment exceeds the bounded synthesis page size; the job cannot safely continue.");
      if (page && page.length + row.length + 1 > pageBudget) { pages.push(page); page = ""; }
      page += `${page ? "\n" : ""}${row}`;
    }
    if (page) pages.push(page);
    return pages;
  }
  async auditChunkAgainstMemory(text: string, jobId: string, jobType: string) {
    const evidence = (await this.loadAllTiers(jobId, jobType)).flatMap(t => Object.values(t.tree as Tree));
    const claims = text.split(/(?<=[.!?])\s+/).filter(x => x.trim()).map(claim => {
      const tokens = claim.toLowerCase().match(/[a-z0-9]{4,}/g) ?? [];
      const matching = evidence.filter(e => tokens.filter(t => e.toLowerCase().includes(t)).length >= Math.min(2, tokens.length));
      const contradiction = evidence.filter(e => e.startsWith("REJECTS:") && tokens.some(t => e.toLowerCase().includes(t)));
      return { text: claim, status: (contradiction.length ? "CONTRADICTED" : matching.length ? "VERIFIED" : "UNVERIFIABLE") as "CONTRADICTED" | "VERIFIED" | "UNVERIFIABLE", evidence: contradiction.length ? contradiction : matching };
    });
    return { claims, summary: { verified: claims.filter(c => c.status === "VERIFIED").length, contradicted: claims.filter(c => c.status === "CONTRADICTED").length, unverifiable: claims.filter(c => c.status === "UNVERIFIABLE").length } };
  }
  private async get(jobId: string, jobType: string, tier: number) {
    const [row] = await db.select().from(tractatusTiers).where(and(eq(tractatusTiers.jobId, jobId), eq(tractatusTiers.jobType, jobType), eq(tractatusTiers.tier, tier)));
    return row;
  }
}