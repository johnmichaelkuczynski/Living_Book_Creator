import { z } from "zod";
import { db } from "../db";
import { coherenceArtifacts, coherenceJobUnits, coherenceJobs, documentSegments, documents } from "@shared/schema";
import { chunkDocument, planHierarchy, wordCount } from "./chunker";
import { ANTI_SYCOPHANCY_CLAUSES, TractatusMemory, type Skeleton } from "./tractatusMemory";
import { createHash, randomUUID } from "node:crypto";
import { currentUserId, optionalUserId } from "../authContext";
import { and, asc, eq, gt, inArray, isNull, lt, or } from "drizzle-orm";
import { routeChat, type CoherenceChat, type CoherenceProvider } from "./providerRouter";
import { AsyncLocalStorage } from "node:async_hooks";

export const operationSchema = z.enum(["query", "tractatus", "rewrite", "podcast", "test", "outline", "study-guide", "literature-review", "summary", "thesis-analysis", "diagram", "chat", "synthesize"]);
export type Operation = z.infer<typeof operationSchema>;
export const MAX_REQUEST_CHARS = 24_000;
export const MAX_MAP_WORDS = 3_200;
const skeletonSchema = z.object({ thesis: z.string(), outline: z.array(z.string()), keyTerms: z.array(z.object({ term: z.string(), definition: z.string() })), commitmentLedger: z.object({ asserts: z.array(z.string()), rejects: z.array(z.string()), assumes: z.array(z.string()) }), entities: z.array(z.string()), audienceParams: z.string().optional(), rigorLevel: z.string().optional() });
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
function packByCharacters(values: string[], budget: number) {
  const groups: string[][] = []; let group: string[] = []; let used = 0;
  for (const value of values) {
    if (value.length > budget) throw new Error("A generated artifact exceeded the next-stage request budget; it remains stored for retry.");
    if (group.length && used + value.length + 5 > budget) {
      groups.push(group); group = []; used = 0;
    }
    group.push(value); used += value.length + 5;
  }
  if (group.length) groups.push(group);
  return groups;
}
const operationGuidance = (operation: Operation) => ({
  query: "Answer the question with numbered findings and cite source segment/page metadata.",
  tractatus: "Emit a flat, structured Tractatus tree using only approved tags.",
  rewrite: "Rewrite while preserving commitments and explicit conflicts.",
  podcast: "Create a speaker-ready episode script with sections.",
  test: "Create questions, answers, and rationales.",
  outline: "Create a hierarchical outline.", "study-guide": "Create concepts, review prompts, and explanations.",
  "literature-review": "Compare claims, evidence, and limitations.", summary: "Summarize claims and caveats.",
  "thesis-analysis": "Analyze thesis, support, objections, and assumptions.", diagram: "Return a structured diagram specification.",
  chat: "Answer the user's document question directly.", synthesize: "Synthesize faithfully."
}[operation]);
function protectedSourceExcerpts(value: string) {
  const excerpts: string[] = [];
  for (const sentence of value.split(/(?<=[.!?])\s+|\n+/)) {
    const clean = sentence.trim();
    if (clean && /\b(rejects?|rejected|denies?|refutes?|never|must not|cannot|fails?|false|counterexample|contradict(?:s|ion|ory)?)\b/i.test(clean)) excerpts.push(clean);
  }
  return excerpts;
}
function mergeProtectedCommitments(skeleton: Skeleton, protectedExcerpts: string[]): Skeleton {
  const rejects = Array.from(new Set([...skeleton.commitmentLedger.rejects, ...protectedExcerpts]));
  return { ...skeleton, commitmentLedger: { ...skeleton.commitmentLedger, rejects } };
}
function parseBoundaryDirectives(value: string) {
  try {
    const candidate = value.match(/\[[\s\S]*\]/)?.[0] ?? "";
    const parsed = JSON.parse(candidate) as Array<{ afterUnit?: unknown; directive?: unknown }>;
    return parsed.filter(item => Number.isInteger(item.afterUnit) && typeof item.directive === "string")
      .map(item => ({ afterUnit: Number(item.afterUnit), directive: String(item.directive).trim() || "NO_REPAIR" }));
  } catch {
    return [];
  }
}

export class CoherenceEngine {
  constructor(
    private provider: CoherenceProvider = "openai",
    private chat: CoherenceChat = routeChat,
  ) {}

  async plan(documentId: number, text = "", scope?: { fromSegment: number; toSegment: number }) {
    const drafts = await this.ensureDocumentSegments(documentId, text);
    const selected = scope ? drafts.filter(s => s.segmentIndex >= scope.fromSegment - 1 && s.segmentIndex <= scope.toSegment - 1) : drafts;
    if (!selected.length) throw new Error("The requested segment range is empty.");
    const hierarchy = planHierarchy(selected.length);
    return { order: hierarchy.direct ? ["Direct response"] : ["Map document", "Process segments", "Synthesize recursively"], segments: selected.length, hierarchyOrder: hierarchy.maxOrder, estimatedModelCalls: selected.length + (hierarchy.direct ? 1 : Math.ceil(selected.length / 8) + 2), estimatedSeconds: selected.length * 12 + 10, warning: selected.length > 60 ? "Large range: processing is bounded and may take several minutes." : undefined, totalWords: selected.reduce((n, s) => n + s.wordCount, 0), hierarchy, drafts: selected };
  }

  async start(documentId: number, text: string, operation: Operation, instructions = "", provider = this.provider, scope?: { fromSegment: number; toSegment: number }) {
    const planned = await this.plan(documentId, text, scope);
    const persisted = planned.drafts;
    const job = await db.transaction(async tx => {
      const [created] = await tx.insert(coherenceJobs).values({ userId: currentUserId(), documentId, operation, provider, instructions, hierarchy: planned.hierarchy as unknown as Record<string, unknown>, progress: { completed: 0, total: planned.segments, phase: "planned", warnings: [], driftAlerts: [] } }).returning();
      for (let offset = 0; offset < persisted.length; offset += 250) {
        await tx.insert(coherenceJobUnits).values(persisted.slice(offset, offset + 250).map((segment, index) => ({
          jobId: created.id,
          unitIndex: offset + index,
          order: 0,
          segmentIds: [segment.id],
          inputChecksum: segment.checksum,
        })));
      }
      return created;
    });
    void this.run(job.id);
    return job;
  }

  async planComposite(documentIds: number[]) {
    const segments = await this.ensureCompositeSegments(documentIds);
    const hierarchy = planHierarchy(segments.length);
    const mapCalls = hierarchy.direct ? 0 : Math.ceil(segments.reduce((sum, segment) => sum + segment.wordCount, 0) / MAX_MAP_WORDS);
    return {
      order: hierarchy.direct ? ["Direct response"] : ["Map both documents", "Process source segments", "Audit boundaries", "Synthesize recursively"],
      segments: segments.length,
      hierarchyOrder: hierarchy.maxOrder,
      estimatedModelCalls: segments.length + mapCalls + Math.ceil(Math.max(0, segments.length - 1) / 8) + 2,
      estimatedSeconds: segments.length * 12 + mapCalls * 10 + 20,
      warning: segments.length > 60 ? "Large comparison: use segment ranges in the individual document workspace when possible." : undefined,
      totalWords: segments.reduce((sum, segment) => sum + segment.wordCount, 0),
      hierarchy,
    };
  }

  async startComposite(documentIds: number[], operation: Operation, instructions = "", provider = this.provider) {
    const segments = await this.ensureCompositeSegments(documentIds);
    const hierarchy = planHierarchy(segments.length);
    const job = await db.transaction(async tx => {
      const [created] = await tx.insert(coherenceJobs).values({
        userId: currentUserId(),
        documentId: documentIds[0],
        operation,
        provider,
        instructions,
        input: { documentIds },
        hierarchy: hierarchy as unknown as Record<string, unknown>,
        progress: { completed: 0, total: segments.length, phase: "planned", warnings: [], driftAlerts: [] },
      }).returning();
      for (let offset = 0; offset < segments.length; offset += 250) {
        await tx.insert(coherenceJobUnits).values(segments.slice(offset, offset + 250).map((segment, index) => ({
          jobId: created.id,
          unitIndex: offset + index,
          order: 0,
          segmentIds: [segment.id],
          inputChecksum: segment.checksum,
        })));
      }
      return created;
    });
    void this.run(job.id);
    return job;
  }

  async run(jobId: string) {
    const runnerToken = randomUUID();
    const claimedAt = new Date();
    const [job] = await db.update(coherenceJobs).set({
      runnerToken,
      runnerHeartbeatAt: claimedAt,
      runnerLeaseExpiresAt: new Date(claimedAt.getTime() + RUNNER_LEASE_MS),
      updatedAt: claimedAt,
    })
      .where(and(
        eq(coherenceJobs.id, jobId),
        or(isNull(coherenceJobs.runnerToken), lt(coherenceJobs.runnerLeaseExpiresAt, claimedAt)),
        inArray(coherenceJobs.status, ["planned", "skeleton", "processing", "synthesizing"]),
      ))
      .returning();
    if (!job) return;
    const heartbeat = setInterval(() => {
      void this.renewLease(jobId, runnerToken).catch(() => {});
    }, RUNNER_HEARTBEAT_MS);
    heartbeat.unref();
    try {
      await runnerContext.run({ jobId, runnerToken }, async () => {
        await this.fencedJobUpdate(jobId, { status: "skeleton", updatedAt: new Date(), error: null });
        const unitRows = await db.select().from(coherenceJobUnits).where(eq(coherenceJobUnits.jobId, jobId));
        const segmentIds = unitRows.flatMap(u => u.segmentIds);
        const unorderedSegments = await db.select().from(documentSegments).where(inArray(documentSegments.id, segmentIds));
        const segmentsById = new Map(unorderedSegments.map(segment => [segment.id, segment]));
        const segments = segmentIds.map(id => segmentsById.get(id)).filter((segment): segment is NonNullable<typeof segment> => Boolean(segment));
        if (!segments.length) throw new Error("No durable segments found. Re-plan this document before starting.");
        if ((job.hierarchy as { direct?: boolean }).direct) {
          await this.processDirect(jobId, segments[0].text);
          return;
        }
        const skeleton = job.skeleton ? skeletonSchema.parse(job.skeleton) : await this.extractSkeletonFromSegments(jobId, segments, job.instructions ?? "", job.provider as CoherenceProvider);
        await this.fencedJobUpdate(jobId, { skeleton, status: "processing", updatedAt: new Date() });
        const memory = new TractatusMemory(
          job.provider as CoherenceProvider,
          () => {},
          (memoryJobId, mutation) => this.fencedMutation(memoryJobId, mutation),
          (provider, system, prompt, maxTokens) => this.callProvider(jobId, provider, system, prompt, maxTokens),
        );
        await memory.skeletonToTier0(skeleton, jobId, job.operation);
        const units = await db.select().from(coherenceJobUnits).where(and(eq(coherenceJobUnits.jobId, jobId), eq(coherenceJobUnits.order, 0))).orderBy(asc(coherenceJobUnits.unitIndex));
        for (const unit of units) await this.processUnit(jobId, unit.id, skeleton, memory);
        await this.auditBoundaries(jobId, memory);
        await this.synthesize(jobId, skeleton, memory);
      });
    } catch (error) {
      if (error instanceof RunnerLeaseLostError) return;
      if ((await this.requireJob(jobId)).cancelRequested) {
        await this.fencedJobUpdateForToken(jobId, runnerToken, { status: "cancelled", updatedAt: new Date() });
        return;
      }
      await this.fencedJobUpdateForToken(jobId, runnerToken, { status: "failed", error: error instanceof Error ? error.message : "Unknown coherence failure", updatedAt: new Date() });
    } finally {
      clearInterval(heartbeat);
      await db.update(coherenceJobs).set({ runnerToken: null, runnerLeaseExpiresAt: null, runnerHeartbeatAt: null, updatedAt: new Date() })
        .where(and(
          eq(coherenceJobs.id, jobId),
          eq(coherenceJobs.runnerToken, runnerToken),
          gt(coherenceJobs.runnerLeaseExpiresAt, new Date()),
        ));
    }
  }

  async cancel(jobId: string) {
    await this.requireJob(jobId);
    await db.update(coherenceJobs).set({ cancelRequested: true, status: "cancelling", updatedAt: new Date() }).where(eq(coherenceJobs.id, jobId));
  }

  async resume(jobId: string) {
    await this.requireJob(jobId);
    const [resumed] = await db.update(coherenceJobs)
      .set({
        cancelRequested: false,
        status: "planned",
        error: null,
        providerCallKey: null,
        providerCallStartedAt: null,
        updatedAt: new Date(),
      })
      .where(and(eq(coherenceJobs.id, jobId), isNull(coherenceJobs.runnerToken), inArray(coherenceJobs.status, ["failed", "cancelled"])))
      .returning();
    if (!resumed) {
      const job = await this.requireJob(jobId);
      throw new Error(job.status === "complete" ? "This job is already complete." : "This job is already running.");
    }
    void this.run(jobId);
  }

  async status(jobId: string) {
    const job = await this.requireJob(jobId); const units = await db.select().from(coherenceJobUnits).where(eq(coherenceJobUnits.jobId, jobId));
    const artifacts = await db.select().from(coherenceArtifacts).where(eq(coherenceArtifacts.jobId, jobId)).orderBy(asc(coherenceArtifacts.createdAt));
    const status = ({ planned: "queued", skeleton: "running", processing: "running", synthesizing: "running", complete: "completed", failed: "failed", cancelled: "cancelled", cancelling: "running" } as Record<string, string>)[job.status] ?? "paused";
    return {
      id: job.id,
      jobId: job.id,
      status,
      phase: job.status,
      current: units.filter(u => u.status === "complete").length,
      total: units.length,
      warnings: (job.progress.warnings as string[]) ?? [],
      driftAlerts: (job.progress.driftAlerts as string[]) ?? [],
      excerpts: artifacts.filter(a => a.kind === "unit-output").slice(-3).map(a => a.content.slice(0, 400)),
      provenance: artifacts.slice(-20).map(artifact => ({
        kind: artifact.kind,
        unitId: artifact.unitId,
        checksum: artifact.checksum,
        data: artifact.data,
      })),
      output: artifacts.find(a => a.id === job.finalArtifactId)?.content ?? "",
      error: job.error ?? undefined,
    };
  }

  async audit(jobId: string, text: string) { const job = await this.requireJob(jobId); return new TractatusMemory(job.provider as CoherenceProvider).auditChunkAgainstMemory(text, jobId, job.operation); }

  private async processDirect(jobId: string, source: string) {
    const job = await this.requireJob(jobId);
    if (job.cancelRequested) throw new Error("Job cancelled by request.");
    const [unit] = await db.select().from(coherenceJobUnits).where(eq(coherenceJobUnits.jobId, jobId));
    const [existing] = await db.select().from(coherenceArtifacts)
      .where(and(eq(coherenceArtifacts.jobId, jobId), eq(coherenceArtifacts.kind, "final")));
    if (existing) {
      await this.finishWithArtifact(jobId, existing.id, unit?.id);
      return;
    }
    const prompt = `OPERATION: ${job.operation}
${operationGuidance(job.operation as Operation)}
INSTRUCTIONS: ${job.instructions ?? ""}
${ANTI_SYCOPHANCY_CLAUSES}

SOURCE:
${source}`;
    if (prompt.length > MAX_REQUEST_CHARS) throw new Error("Direct input exceeded its request budget; use hierarchical processing.");
    const output = await this.callProvider(jobId, job.provider as CoherenceProvider, "Complete the requested document operation faithfully.", prompt);
    if (!output.trim()) throw new Error("Provider returned an empty direct result.");
    if ((await this.requireJob(jobId)).cancelRequested) throw new Error("Job cancelled by request.");
    let [artifact] = await this.fencedMutation(jobId, tx =>
      tx.insert(coherenceArtifacts).values({
        jobId, unitId: unit?.id, kind: "final", inputKey: "final", content: output, checksum: hash(output), data: { order: 0 },
      }).onConflictDoNothing().returning(),
    );
    if (!artifact) {
      [artifact] = await db.select().from(coherenceArtifacts)
        .where(and(eq(coherenceArtifacts.jobId, jobId), eq(coherenceArtifacts.kind, "final"), eq(coherenceArtifacts.inputKey, "final")));
    }
    if (!artifact) throw new Error("The final artifact could not be checkpointed.");
    await this.finishWithArtifact(jobId, artifact.id, unit?.id);
  }

  private async processUnit(jobId: string, unitId: string, skeleton: Skeleton, memory: TractatusMemory) {
    const job = await this.requireJob(jobId); if (job.cancelRequested) throw new Error("Job cancelled by request.");
    const [unit] = await db.select().from(coherenceJobUnits).where(eq(coherenceJobUnits.id, unitId));
    if (!unit || unit.status === "complete") return;
    const segments = await db.select().from(documentSegments).where(inArray(documentSegments.id, unit.segmentIds));
    if (!segments.length) throw new Error(`Unit ${unitId} references missing durable segments.`);
    const [existingArtifact] = await db.select().from(coherenceArtifacts)
      .where(and(eq(coherenceArtifacts.unitId, unitId), eq(coherenceArtifacts.kind, "unit-output")));
    let artifact = existingArtifact;
    let output = existingArtifact?.content ?? "";
    if (!artifact) {
      const context = await memory.buildTieredPromptContext(jobId, job.operation);
      const source = segments.map(s => `[Document ${s.documentId}; source segment ${s.segmentIndex + 1}; pages ${s.pageStart ?? "unknown"}-${s.pageEnd ?? "unknown"}]\n${s.text}`).join("");
      const prompt = `OPERATION: ${job.operation}\n${operationGuidance(job.operation as Operation)}\nINSTRUCTIONS: ${job.instructions ?? ""}\n${ANTI_SYCOPHANCY_CLAUSES}\n\nMEMORY:\n${context}\n\nSOURCE SEGMENT:\n${source}\n\nReturn result then DELTA_JSON: {"asserts":[],"rejects":[],"assumes":[],"open":[],"key_term":[],"entity":[],"conflict_flag":[]}.`;
      if (prompt.length > MAX_REQUEST_CHARS) throw new Error("A bounded unit exceeded the request limit; re-plan with smaller segments.");
      await this.fencedMutation(jobId, tx =>
        tx.update(coherenceJobUnits).set({ status: "processing", attempts: unit.attempts + 1, prompt, updatedAt: new Date() }).where(eq(coherenceJobUnits.id, unitId)),
      );
      output = await this.callProvider(jobId, job.provider as CoherenceProvider, "Produce a coherent bounded document unit in at most 800 words; explicitly flag conflicts.", prompt, 1200);
      if (!output.trim()) throw new Error(`Provider returned an empty result for unit ${unit.unitIndex}.`);
      [artifact] = await this.fencedMutation(jobId, tx =>
        tx.insert(coherenceArtifacts).values({
          jobId,
          unitId,
          kind: "unit-output",
          content: output,
          checksum: hash(output),
          data: {
            words: wordCount(output),
            segmentIds: unit.segmentIds,
            source: segments.map(segment => ({
              documentId: segment.documentId,
              segmentIndex: segment.segmentIndex,
              pageStart: segment.pageStart,
              pageEnd: segment.pageEnd,
              checksum: segment.checksum,
            })),
          },
        }).returning(),
      );
    }
    if (!artifact) throw new Error(`Unit ${unit.unitIndex} did not produce a durable artifact.`);
    await this.fencedMutation(jobId, tx =>
      tx.update(coherenceJobUnits).set({ status: "processing", outputArtifactId: artifact.id, updatedAt: new Date() }).where(eq(coherenceJobUnits.id, unitId)),
    );
    const deltaMatch = output.match(/DELTA_JSON:\s*(\{[\s\S]*\})\s*$/);
    let delta: unknown = { open: ["Delta extraction unavailable; review unit artifact."] };
    try { if (deltaMatch) delta = JSON.parse(deltaMatch[1]); } catch { /* explicit fallback is retained in memory */ }
    const memoryUpdate = unit.memoryApplied ? { compressed: false } : await memory.updateLiveTier(jobId, job.operation, delta);
    await this.fencedMutation(jobId, tx =>
      tx.update(coherenceJobUnits).set({ status: "complete", memoryApplied: true, outputArtifactId: artifact.id, updatedAt: new Date() }).where(eq(coherenceJobUnits.id, unitId)),
    );
    const allUnits = await db.select({ status: coherenceJobUnits.status }).from(coherenceJobUnits).where(eq(coherenceJobUnits.jobId, jobId));
    const complete = allUnits.filter(item => item.status === "complete").length;
    const latest = await this.requireJob(jobId);
    const warnings = memoryUpdate.compressed ? [...((latest.progress.warnings as string[]) ?? []), "Tractatus memory compressed; archive snapshot retained."] : ((latest.progress.warnings as string[]) ?? []);
    await this.fencedJobUpdate(jobId, { progress: { completed: complete, total: allUnits.length, phase: "processing", warnings, driftAlerts: (latest.progress.driftAlerts as string[]) ?? [] }, updatedAt: new Date() });
  }

  private async synthesize(jobId: string, skeleton: Skeleton, memory: TractatusMemory) {
    const job = await this.requireJob(jobId); if (job.cancelRequested) throw new Error("Job cancelled by request.");
    await this.fencedJobUpdate(jobId, { status: "synthesizing", updatedAt: new Date() });
    const [existingFinal] = await db.select().from(coherenceArtifacts)
      .where(and(eq(coherenceArtifacts.jobId, jobId), eq(coherenceArtifacts.kind, "final")));
    if (existingFinal) {
      await this.finishWithArtifact(jobId, existingFinal.id);
      return;
    }
    const artifacts = await db.select().from(coherenceArtifacts).where(and(eq(coherenceArtifacts.jobId, jobId), eq(coherenceArtifacts.kind, "unit-output"))).orderBy(asc(coherenceArtifacts.createdAt));
    const audits = await db.select().from(coherenceArtifacts).where(and(eq(coherenceArtifacts.jobId, jobId), eq(coherenceArtifacts.kind, "boundary-audit"))).orderBy(asc(coherenceArtifacts.createdAt));
    const repairDirectives = audits.filter(audit => !/\bNO_REPAIR\b/i.test(audit.content)).map(audit => audit.content).join("\n\n").slice(-3000);
    if (job.operation === "tractatus") {
      const tiers = await memory.loadAllTiers(jobId, job.operation);
      const final = tiers.map(tier =>
        `TIER ${tier.tier}\n${Object.entries(tier.tree as Record<string, string>).map(([key, value]) => `${key}: ${value}`).join("\n")}`,
      ).join("\n\n");
      const [artifact] = await this.fencedMutation(jobId, tx =>
        tx.insert(coherenceArtifacts).values({ jobId, kind: "final", inputKey: "final", content: final, checksum: hash(final), data: { levels: 0, format: "tractatus-tree" } }).onConflictDoNothing().returning(),
      );
      if (!artifact) throw new RunnerLeaseLostError(jobId);
      await this.finishWithArtifact(jobId, artifact.id);
      return;
    }
    if (job.operation === "rewrite") {
      const repairs = await db.select().from(coherenceArtifacts)
        .where(and(eq(coherenceArtifacts.jobId, jobId), eq(coherenceArtifacts.kind, "boundary-repair")));
      const repairsAfter = new Map<number, string[]>();
      for (const repair of repairs) {
        const afterUnit = Number((repair.data as { insertAfterUnit?: number }).insertAfterUnit);
        repairsAfter.set(afterUnit, [...(repairsAfter.get(afterUnit) ?? []), repair.content]);
      }
      const stitched: string[] = [];
      artifacts.forEach((artifact, index) => {
        stitched.push(artifact.content.replace(/\n?DELTA_JSON:\s*\{[\s\S]*\}\s*$/, ""));
        stitched.push(...(repairsAfter.get(index + 1) ?? []));
      });
      const final = stitched.join("\n\n");
      const [artifact] = await this.fencedMutation(jobId, tx =>
        tx.insert(coherenceArtifacts).values({ jobId, kind: "final", inputKey: "final", content: final, checksum: hash(final), data: { levels: 0, stitching: "lossless-order" } }).onConflictDoNothing().returning(),
      );
      if (!artifact) throw new RunnerLeaseLostError(jobId);
      await this.finishWithArtifact(jobId, artifact.id);
      return;
    }
    // Recursively reduce bounded batches; never silently truncate an artifact.
    const protectedPages = await memory.buildProtectedPages(jobId, job.operation);
    let layer = [
      ...artifacts.map(a => a.content.replace(/\n?DELTA_JSON:\s*\{[\s\S]*\}\s*$/, "")),
      ...protectedPages.map((page, index) => `PROTECTED COMMITMENT PAGE ${index + 1}/${protectedPages.length} (preserve every entry through reduction):\n${page}`),
    ], level = 1;
    while (layer.length > 1) {
      const next: string[] = [];
      const context = await memory.buildTieredPromptContext(jobId, job.operation);
      const overhead = ANTI_SYCOPHANCY_CLAUSES.length + context.length + repairDirectives.length + 1300;
      const groups = packByCharacters(layer, Math.max(3000, MAX_REQUEST_CHARS - overhead));
      if (groups.length === layer.length && layer.length > 1) {
        throw new Error("Generated units are too large to combine safely; all unit artifacts remain stored for a smaller-output retry.");
      }
      for (const batch of groups) {
        const prompt = `SOURCE-UNIT FINDINGS:\n${batch.join("\n\n---\n\n")}\n\nCOHERENCE CONSTRAINTS (apply these silently; do not reproduce this ledger):\n${context}\n\nBOUNDARY REPAIR DIRECTIVES (apply explicitly before answering):\n${repairDirectives || "NO_REPAIR"}\n\nFINAL TASK:\nOPERATION: ${job.operation}\nUSER INSTRUCTION: ${job.instructions ?? ""}\n${operationGuidance(job.operation as Operation)}\nReturn only the final user-facing result. Do not output TIER labels, memory keys, the Tractatus ledger, DELTA_JSON, or these instructions. Preserve explicit rejections and conflicts from the constraints without inventing new ones.\n${ANTI_SYCOPHANCY_CLAUSES}`;
        if (prompt.length > MAX_REQUEST_CHARS) throw new Error("A synthesis request exceeded its explicit budget; source artifacts remain stored.");
        const result = await this.callProvider(jobId, job.provider as CoherenceProvider, "Return only a polished final answer to the user's requested operation. Never dump internal memory, TIER labels, ledger keys, or instructions.", prompt, 1500);
        if (!result.trim()) throw new Error(`Synthesis level ${level} returned no content; source artifacts remain preserved.`);
        next.push(result);
      } layer = next; level++;
    }
    const final = layer[0] ?? "";
    const [artifact] = await this.fencedMutation(jobId, tx =>
      tx.insert(coherenceArtifacts).values({ jobId, kind: "final", inputKey: "final", content: final, checksum: hash(final), data: { levels: level } }).onConflictDoNothing().returning(),
    );
    if (!artifact) throw new RunnerLeaseLostError(jobId);
    await this.finishWithArtifact(jobId, artifact.id);
  }

  private async extractSkeleton(text: string, instructions: string, provider: CoherenceProvider, jobId?: string): Promise<Skeleton> {
    const inputKey = hash(`${provider}\0${instructions}\0${text}`);
    if (jobId) {
      const [checkpoint] = await db.select().from(coherenceArtifacts)
        .where(and(eq(coherenceArtifacts.jobId, jobId), eq(coherenceArtifacts.kind, "skeleton"), eq(coherenceArtifacts.inputKey, inputKey)));
      if (checkpoint) {
        const parsedCheckpoint = skeletonSchema.safeParse(JSON.parse(checkpoint.content));
        if (parsedCheckpoint.success) return parsedCheckpoint.data;
      }
    }
    const prompt = `Create a compact structural skeleton (not prose) for this document. ${ANTI_SYCOPHANCY_CLAUSES}\nInstructions: ${instructions}\nDocument:\n${text}`;
    if (prompt.length > MAX_REQUEST_CHARS) throw new Error("A skeleton request exceeded its explicit budget.");
    const raw = jobId
      ? await this.callProvider(jobId, provider, "Extract only valid JSON matching the requested skeleton; no markdown.", prompt, 1800)
      : await this.chat(provider, "Extract only valid JSON matching the requested skeleton; no markdown.", prompt, 1800);
    const object = raw.replace(/```(?:json)?/gi, "").match(/\{[\s\S]*\}/)?.[0];
    let json: unknown = null; try { json = object ? JSON.parse(object) : null; } catch { /* safe validation below */ }
    const parsed = skeletonSchema.safeParse(json);
    const skeleton = parsed.success ? parsed.data : this.fallbackSkeleton(text, instructions);
    if (jobId) {
      await this.fencedMutation(jobId, tx =>
        tx.insert(coherenceArtifacts).values({
          jobId,
          kind: "skeleton",
          inputKey,
          content: JSON.stringify(skeleton),
          checksum: hash(JSON.stringify(skeleton)),
          data: { provider },
        }).onConflictDoNothing(),
      );
    }
    return skeleton;
  }

  private async extractSkeletonFromSegments(jobId: string, segments: Array<{ id: string; text: string; wordCount: number; checksum: string }>, instructions: string, provider: CoherenceProvider) {
    const protectedExcerpts = segments.flatMap(segment => protectedSourceExcerpts(segment.text));
    if (segments.length === 1) return mergeProtectedCommitments(await this.extractSkeleton(segments[0].text.slice(0, MAX_REQUEST_CHARS), instructions, provider, jobId), protectedExcerpts);
    const existing = await db.select().from(coherenceArtifacts)
      .where(and(eq(coherenceArtifacts.jobId, jobId), eq(coherenceArtifacts.kind, "leaf-map")))
      .orderBy(asc(coherenceArtifacts.createdAt));
    const totalWords = segments.reduce((sum, segment) => sum + segment.wordCount, 0);
    const existingWords = existing.reduce((sum, artifact) => sum + Number((artifact.data as { words?: number })?.words ?? 0), 0);
    if (existing.length && existingWords >= totalWords) {
      return mergeProtectedCommitments(await this.reduceMaps(jobId, existing.map(artifact => artifact.content), instructions, provider), protectedExcerpts);
    }
    const maps: string[] = []; let bucket = "", words = 0;
    let sourceSegmentIds: string[] = [];
    const mapBucket = async () => {
      if (!bucket) return;
      const inputChecksum = hash(bucket);
      const cached = existing.find(artifact => artifact.inputKey === inputChecksum || (artifact.data as { inputChecksum?: string })?.inputChecksum === inputChecksum);
      if (cached) maps.push(cached.content);
      else {
        const mapPrompt = `${ANTI_SYCOPHANCY_CLAUSES}\n\nMap claims, terms, REJECTS, and conflicts with source segment labels. Quote negative commitments verbatim.\n${bucket}`;
        if (mapPrompt.length > MAX_REQUEST_CHARS) throw new Error("A leaf-map request exceeded its explicit budget.");
        const map = await this.callProvider(jobId, provider, "Return a compact factual map under 700 words. Preserve verbatim REJECTS and source labels.", mapPrompt, 1000);
        maps.push(map);
        await this.fencedMutation(jobId, tx =>
          tx.insert(coherenceArtifacts).values({ jobId, kind: "leaf-map", inputKey: inputChecksum, content: map, checksum: hash(map), data: { words, sourceSegmentIds, inputChecksum } }).onConflictDoNothing(),
        );
      }
      bucket = ""; words = 0; sourceSegmentIds = [];
    };
    for (const segment of segments) {
      if ((await this.requireJob(jobId)).cancelRequested) throw new Error("Job cancelled by request.");
      const labeled = `[Source segment ${segment.id}]\n${segment.text}`;
      if (bucket && (words + segment.wordCount > MAX_MAP_WORDS || bucket.length + labeled.length > MAX_REQUEST_CHARS - ANTI_SYCOPHANCY_CLAUSES.length - 700)) await mapBucket();
      bucket += labeled; words += segment.wordCount; sourceSegmentIds.push(segment.id);
    }
    await mapBucket();
    return mergeProtectedCommitments(await this.reduceMaps(jobId, maps, instructions, provider), protectedExcerpts);
  }

  private async reduceMaps(jobId: string, maps: string[], instructions: string, provider: CoherenceProvider) {
    // Persisted map artifacts are intentionally independent from the final skeleton.
    const existingReduced = await db.select().from(coherenceArtifacts)
      .where(and(eq(coherenceArtifacts.jobId, jobId), eq(coherenceArtifacts.kind, "reduced-map")));
    let layer = maps; while (layer.length > 1) {
      if ((await this.requireJob(jobId)).cancelRequested) throw new Error("Job cancelled by request.");
      const next: string[] = [];
      const groups = packByCharacters(layer, MAX_REQUEST_CHARS - 1000);
      if (groups.length === layer.length) throw new Error("Map outputs could not be reduced within the request budget.");
      for (const group of groups) {
        const inputKey = hash(group.join("\n---\n"));
        const cached = existingReduced.find(artifact => artifact.inputKey === inputKey);
        const map = cached?.content ?? await this.callProvider(jobId, provider, "Merge maps faithfully into a compact map under 700 words.", `${ANTI_SYCOPHANCY_CLAUSES}\n${group.join("\n---\n")}`, 1000);
        next.push(map);
        if (!cached) {
          const [created] = await this.fencedMutation(jobId, tx =>
            tx.insert(coherenceArtifacts).values({ jobId, kind: "reduced-map", inputKey, content: map, checksum: hash(map), data: { inputs: group.length } }).onConflictDoNothing().returning(),
          );
          if (created) existingReduced.push(created);
        }
      }
      layer = next;
    }
    return this.extractSkeleton(layer[0], instructions, provider, jobId);
  }

  private fallbackSkeleton(text: string, instructions: string): Skeleton {
    const clean = (value: string) => value.replace(/^[-*#\s]+/, "").replace(/\*\*/g, "").trim();
    const lines = text.split(/\r?\n/).map(clean).filter(Boolean);
    const asserts: string[] = [], rejects: string[] = [], assumes: string[] = [];
    const keyTerms: Array<{ term: string; definition: string }> = [];
    let section: string = "";
    for (const line of lines) {
      const heading = line.toLowerCase().replace(/:$/, "");
      if (["claims", "terms", "rejects", "conflicts", "observations"].includes(heading)) {
        section = heading; continue;
      }
      if (section === "rejects") rejects.push(line);
      else if (section === "terms") {
        const match = line.match(/^([^:]{2,80}):\s+(.{3,500})$/);
        if (match) keyTerms.push({ term: clean(match[1]), definition: clean(match[2]) });
      } else if (section === "claims" || section === "observations") asserts.push(line);
      else if (section === "conflicts") assumes.push(`CONFLICT_FLAG: ${line}`);
    }
    if (!asserts.length) asserts.push(...lines.filter(line => !/^(terms?|rejects?|claims?|conflicts?|observations?):?$/i.test(line)).slice(0, 40));
    return {
      thesis: asserts[0] || clean(instructions) || "The source requires evidence-led synthesis.",
      outline: asserts.slice(0, 20),
      keyTerms: keyTerms.slice(0, 30),
      commitmentLedger: { asserts: asserts.slice(0, 40), rejects: rejects.slice(0, 25), assumes: assumes.slice(0, 25) },
      entities: [],
      audienceParams: "Preserve source meaning and provenance.",
      rigorLevel: "Explicitly distinguish assertions, rejections, assumptions, and unresolved conflicts.",
    };
  }

  private async auditBoundaries(jobId: string, memory: TractatusMemory) {
    const job = await this.requireJob(jobId);
    const artifacts = await db.select().from(coherenceArtifacts)
      .where(and(eq(coherenceArtifacts.jobId, jobId), eq(coherenceArtifacts.kind, "unit-output")))
      .orderBy(asc(coherenceArtifacts.createdAt));
    const alerts: string[] = [];
    for (let i = 0; i < artifacts.length - 1; i += 8) {
      if ((await this.requireJob(jobId)).cancelRequested) throw new Error("Job cancelled by request.");
      const windowArtifacts = artifacts.slice(i, i + 9);
      const window = windowArtifacts.map((artifact, index) => {
        const text = artifact.content;
        return `UNIT ${i + index + 1} END/START:\n${text.slice(0, 300)}\n...\n${text.slice(-300)}`;
      }).join("\n\n---\n\n");
      const batchInputKey = hash(windowArtifacts.map(artifact => artifact.checksum).join("\0"));
      let [batchArtifact] = await db.select().from(coherenceArtifacts)
        .where(and(eq(coherenceArtifacts.jobId, jobId), eq(coherenceArtifacts.kind, "boundary-audit-batch"), eq(coherenceArtifacts.inputKey, batchInputKey)));
      if (!batchArtifact) {
        const boundaries = windowArtifacts.slice(0, -1).map((_, index) => i + index + 1);
        const prompt = `${ANTI_SYCOPHANCY_CLAUSES}\n\n${await memory.buildTieredPromptContext(jobId, job.operation)}\n\nAudit every adjacent boundary listed here for drift, contradiction, duplicate transitions, dropped REJECTS, and unsupported claims. Return ONLY a JSON array with exactly one object per boundary: [{"afterUnit": ${boundaries[0]}, "directive": "NO_REPAIR or a precise repair directive"}]. Boundaries: ${boundaries.join(", ")}.\n${window}`;
        if (prompt.length > MAX_REQUEST_CHARS) throw new Error("A boundary audit exceeded its explicit request budget.");
        const auditBatch = await this.callProvider(jobId, job.provider as CoherenceProvider, "Be a strict cross-chunk coherence auditor. Return the requested JSON array only.", prompt, 1500);
        [batchArtifact] = await this.fencedMutation(jobId, tx =>
          tx.insert(coherenceArtifacts).values({
            jobId, kind: "boundary-audit-batch", inputKey: batchInputKey, content: auditBatch, checksum: hash(auditBatch), data: { boundaries },
          }).onConflictDoNothing().returning(),
        );
        if (!batchArtifact) {
          [batchArtifact] = await db.select().from(coherenceArtifacts)
            .where(and(eq(coherenceArtifacts.jobId, jobId), eq(coherenceArtifacts.kind, "boundary-audit-batch"), eq(coherenceArtifacts.inputKey, batchInputKey)));
        }
      }
      if (!batchArtifact) throw new Error("Boundary audit batch was not checkpointed.");
      const parsed = parseBoundaryDirectives(batchArtifact.content);
      for (let pairOffset = 0; pairOffset < windowArtifacts.length - 1; pairOffset++) {
        const afterUnit = i + pairOffset + 1;
        const pairInputKey = hash(`${windowArtifacts[pairOffset].checksum}\0${windowArtifacts[pairOffset + 1].checksum}`);
        let [auditArtifact] = await db.select().from(coherenceArtifacts)
          .where(and(eq(coherenceArtifacts.jobId, jobId), eq(coherenceArtifacts.kind, "boundary-audit"), eq(coherenceArtifacts.inputKey, pairInputKey)));
        const directive = parsed.find(item => item.afterUnit === afterUnit)?.directive
          ?? (/\bNO_REPAIR\b/i.test(batchArtifact.content) ? "NO_REPAIR" : `REPAIR REQUIRED: ${batchArtifact.content}`);
        if (!auditArtifact) {
          [auditArtifact] = await this.fencedMutation(jobId, tx =>
            tx.insert(coherenceArtifacts).values({
              jobId, kind: "boundary-audit", inputKey: pairInputKey, content: directive, checksum: hash(directive),
              data: { afterUnit, leftArtifactId: windowArtifacts[pairOffset].id, rightArtifactId: windowArtifacts[pairOffset + 1].id, memoryApplied: false },
            }).onConflictDoNothing().returning(),
          );
        }
        if (!auditArtifact) continue;
        if (/\bNO_REPAIR\b/i.test(auditArtifact.content)) continue;
        alerts.push(`Boundary after unit ${afterUnit} produced repair directives.`);
        if (!(auditArtifact.data as { memoryApplied?: boolean }).memoryApplied) {
          await memory.updateLiveTier(jobId, job.operation, { conflict_flag: [auditArtifact.content] });
          await this.fencedMutation(jobId, tx =>
            tx.update(coherenceArtifacts).set({ data: { ...auditArtifact.data, memoryApplied: true } }).where(eq(coherenceArtifacts.id, auditArtifact.id)),
          );
        }
        if (job.operation === "rewrite") {
          const left = windowArtifacts[pairOffset].content;
          const right = windowArtifacts[pairOffset + 1].content;
          const exactBoundary = `UNIT ${afterUnit} END:\n${left.slice(-1800)}\n\nUNIT ${afterUnit + 1} START:\n${right.slice(0, 1800)}`;
          const repairInputKey = hash(`${auditArtifact.content}\0${exactBoundary}`);
          const [existingRepair] = await db.select().from(coherenceArtifacts)
            .where(and(eq(coherenceArtifacts.jobId, jobId), eq(coherenceArtifacts.kind, "boundary-repair"), eq(coherenceArtifacts.inputKey, repairInputKey)));
          if (!existingRepair) {
            const repairPrompt = `${ANTI_SYCOPHANCY_CLAUSES}\n\nAUDIT DIRECTIVE:\n${auditArtifact.content}\n\nEXACT ADJACENT BOUNDARY:\n${exactBoundary}\n\nWrite only a concise connective repair passage (maximum 180 words) that applies this directive and can be inserted exactly after unit ${afterUnit}. Do not invent facts, delete conflict, or repeat these instructions.`;
            if (repairPrompt.length > MAX_REQUEST_CHARS) throw new Error("A rewrite repair request exceeded its explicit budget.");
            const repair = await this.callProvider(jobId, job.provider as CoherenceProvider, "Repair this rewrite boundary without inventing facts or deleting conflict.", repairPrompt, 320);
            if (!repair.trim()) throw new Error("A required rewrite boundary repair returned no content; the job was not finalized.");
            await this.fencedMutation(jobId, tx =>
              tx.insert(coherenceArtifacts).values({
                jobId,
                kind: "boundary-repair",
                inputKey: repairInputKey,
                content: repair,
                checksum: hash(repair),
                data: { insertAfterUnit: afterUnit, auditArtifactId: auditArtifact.id },
              }).onConflictDoNothing(),
            );
          }
        }
      }
    }
    if (alerts.length) {
      const latest = await this.requireJob(jobId);
      await this.fencedJobUpdate(jobId, { progress: { ...latest.progress, driftAlerts: alerts }, updatedAt: new Date() });
    }
  }

  private async requireJob(id: string) {
    const userId = optionalUserId();
    const predicate = userId ? and(eq(coherenceJobs.id, id), eq(coherenceJobs.userId, userId)) : eq(coherenceJobs.id, id);
    const [job] = await db.select().from(coherenceJobs).where(predicate);
    if (!job) throw new Error(`Coherence job ${id} was not found.`);
    return job;
  }

  private async finishWithArtifact(jobId: string, artifactId: string, unitId?: string) {
    if (unitId) {
      await this.fencedMutation(jobId, tx =>
        tx.update(coherenceJobUnits)
          .set({ status: "complete", outputArtifactId: artifactId, updatedAt: new Date() })
          .where(eq(coherenceJobUnits.id, unitId)),
      );
    }
    const latest = await this.requireJob(jobId);
    await this.fencedJobUpdate(jobId, {
      status: "complete",
      finalArtifactId: artifactId,
      progress: { ...latest.progress, completed: latest.progress.total, phase: "complete" },
      updatedAt: new Date(),
    });
  }

  private async ensureDocumentSegments(documentId: number, providedText = "") {
    const userId = optionalUserId();
    const [document] = await db.select({
      content: documents.content,
      chunkCount: documents.chunkCount,
    }).from(documents).where(userId
      ? and(eq(documents.id, documentId), eq(documents.userId, userId))
      : eq(documents.id, documentId));
    if (!document) throw new Error(`Document ${documentId} was not found.`);
    const source = providedText || document.content;
    if (!source.trim()) throw new Error(`Document ${documentId} has no durable source text.`);
    const existing = await db.select().from(documentSegments)
      .where(eq(documentSegments.documentId, documentId))
      .orderBy(asc(documentSegments.segmentIndex));
    const expectedCount = Math.max(1, document.chunkCount ?? 1);
    const complete = existing.length === expectedCount && existing.every((segment, index) =>
      segment.segmentIndex === index
      && segment.startOffset === (index === 0 ? 0 : existing[index - 1].endOffset)
      && segment.endOffset <= source.length
      && segment.text === source.slice(segment.startOffset, segment.endOffset)
      && segment.checksum === hash(segment.text))
      && existing[existing.length - 1]?.endOffset === source.length;
    if (complete) return existing;
    const drafts = chunkDocument(source);
    await db.transaction(async tx => {
      await tx.delete(documentSegments).where(eq(documentSegments.documentId, documentId));
      for (let offset = 0; offset < drafts.length; offset += 250) {
        await tx.insert(documentSegments).values(drafts.slice(offset, offset + 250).map(segment => ({ ...segment, documentId })));
      }
      await tx.update(documents).set({
        totalWords: drafts.reduce((sum, segment) => sum + segment.wordCount, 0),
        isChunked: drafts.length > 1,
        chunkCount: Math.max(1, drafts.length),
      }).where(eq(documents.id, documentId));
    });
    return db.select().from(documentSegments)
      .where(eq(documentSegments.documentId, documentId))
      .orderBy(asc(documentSegments.segmentIndex));
  }

  private async ensureCompositeSegments(documentIds: number[]) {
    const uniqueIds = Array.from(new Set(documentIds));
    if (uniqueIds.length < 2) throw new Error("Select at least two documents.");
    for (const documentId of uniqueIds) await this.ensureDocumentSegments(documentId);
    return db.select().from(documentSegments)
      .where(inArray(documentSegments.documentId, uniqueIds))
      .orderBy(asc(documentSegments.documentId), asc(documentSegments.segmentIndex));
  }

  private leaseContext(jobId: string) {
    const context = runnerContext.getStore();
    if (!context || context.jobId !== jobId) throw new RunnerLeaseLostError(jobId);
    return context;
  }

  private async callProvider(
    jobId: string,
    provider: CoherenceProvider,
    system: string,
    prompt: string,
    maxTokens?: number,
  ) {
    const inputKey = hash(`${provider}\0${maxTokens ?? 4000}\0${system}\0${prompt}`);
    const dispatch = await this.fencedMutation(jobId, async tx => {
      const [checkpoint] = await tx.select().from(coherenceArtifacts).where(and(
        eq(coherenceArtifacts.jobId, jobId),
        eq(coherenceArtifacts.kind, "provider-response"),
        eq(coherenceArtifacts.inputKey, inputKey),
      ));
      if (checkpoint) return { checkpoint: checkpoint.content, shouldCall: false };
      const [job] = await tx.select({
        providerCallKey: coherenceJobs.providerCallKey,
      }).from(coherenceJobs).where(eq(coherenceJobs.id, jobId));
      if (job?.providerCallKey) throw new IndeterminateProviderCallError(jobId);
      await tx.update(coherenceJobs).set({
        providerCallKey: inputKey,
        providerCallStartedAt: new Date(),
      }).where(eq(coherenceJobs.id, jobId));
      return { checkpoint: "", shouldCall: true };
    });
    if (!dispatch.shouldCall) return dispatch.checkpoint;

    const result = await this.chat(provider, system, prompt, maxTokens);

    await this.fencedMutation(jobId, async tx => {
      await tx.insert(coherenceArtifacts).values({
        jobId,
        kind: "provider-response",
        inputKey,
        content: result,
        checksum: hash(result),
        data: { provider, maxTokens: maxTokens ?? 4000 },
      }).onConflictDoNothing();
      await tx.update(coherenceJobs).set({
        providerCallKey: null,
        providerCallStartedAt: null,
      }).where(and(
        eq(coherenceJobs.id, jobId),
        eq(coherenceJobs.providerCallKey, inputKey),
      ));
    });
    return result;
  }

  private async assertActiveLease(jobId: string) {
    const { runnerToken } = this.leaseContext(jobId);
    const [active] = await db.select({ id: coherenceJobs.id }).from(coherenceJobs).where(and(
      eq(coherenceJobs.id, jobId),
      eq(coherenceJobs.runnerToken, runnerToken),
      gt(coherenceJobs.runnerLeaseExpiresAt, new Date()),
    ));
    if (!active) throw new RunnerLeaseLostError(jobId);
  }

  private async fencedMutation<T>(jobId: string, mutation: (tx: CoherenceTransaction) => Promise<T>) {
    const { runnerToken } = this.leaseContext(jobId);
    return db.transaction(async tx => {
      const now = new Date();
      const [active] = await tx.update(coherenceJobs).set({
        runnerHeartbeatAt: now,
        runnerLeaseExpiresAt: new Date(now.getTime() + RUNNER_LEASE_MS),
        updatedAt: now,
      }).where(and(
        eq(coherenceJobs.id, jobId),
        eq(coherenceJobs.runnerToken, runnerToken),
        gt(coherenceJobs.runnerLeaseExpiresAt, now),
      )).returning({ id: coherenceJobs.id });
      if (!active) throw new RunnerLeaseLostError(jobId);
      return mutation(tx);
    });
  }

  private async renewLease(jobId: string, runnerToken: string) {
    const now = new Date();
    await db.update(coherenceJobs).set({
      runnerHeartbeatAt: now,
      runnerLeaseExpiresAt: new Date(now.getTime() + RUNNER_LEASE_MS),
      updatedAt: now,
    }).where(and(
      eq(coherenceJobs.id, jobId),
      eq(coherenceJobs.runnerToken, runnerToken),
      gt(coherenceJobs.runnerLeaseExpiresAt, now),
    ));
  }

  private async fencedJobUpdate(jobId: string, values: Partial<typeof coherenceJobs.$inferInsert>) {
    const { runnerToken } = this.leaseContext(jobId);
    return this.fencedJobUpdateForToken(jobId, runnerToken, values);
  }

  private async fencedJobUpdateForToken(jobId: string, runnerToken: string, values: Partial<typeof coherenceJobs.$inferInsert>) {
    const [updated] = await db.update(coherenceJobs).set(values).where(and(
      eq(coherenceJobs.id, jobId),
      eq(coherenceJobs.runnerToken, runnerToken),
      gt(coherenceJobs.runnerLeaseExpiresAt, new Date()),
    )).returning({ id: coherenceJobs.id });
    if (!updated) throw new RunnerLeaseLostError(jobId);
  }
}
/** Invoke once during server startup; only incomplete jobs are resumed. */
export async function recoverPendingJobs() {
  const jobs = await releaseRecoverableJobs();
  for (const job of jobs) if (!job.cancelRequested) void new CoherenceEngine(job.provider as CoherenceProvider).run(job.id);
  return jobs.length;
}

export async function releaseRecoverableJobs(now = new Date()) {
  const jobs = await db.select().from(coherenceJobs).where(and(
    inArray(coherenceJobs.status, ["planned", "skeleton", "processing", "synthesizing"]),
    or(isNull(coherenceJobs.runnerToken), lt(coherenceJobs.runnerLeaseExpiresAt, now)),
  ));
  if (jobs.length) {
    await db.update(coherenceJobs).set({
      runnerToken: null,
      runnerLeaseExpiresAt: null,
      runnerHeartbeatAt: null,
    }).where(and(
      inArray(coherenceJobs.id, jobs.map(job => job.id)),
      or(isNull(coherenceJobs.runnerToken), lt(coherenceJobs.runnerLeaseExpiresAt, now)),
    ));
  }
  return jobs;
}

export const RUNNER_LEASE_MS = 5 * 60_000;

class IndeterminateProviderCallError extends Error {
  constructor(jobId: string) {
    super(`A provider request for coherence job ${jobId} may still be in flight. Automatic recovery stopped to avoid duplicate work; retry the failed job explicitly.`);
    this.name = "IndeterminateProviderCallError";
  }
}

type CoherenceTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const runnerContext = new AsyncLocalStorage<{ jobId: string; runnerToken: string }>();

class RunnerLeaseLostError extends Error {
  constructor(jobId: string) {
    super(`Runner lease for coherence job ${jobId} is no longer active.`);
    this.name = "RunnerLeaseLostError";
  }
}

export const RUNNER_HEARTBEAT_MS = 10_000;
