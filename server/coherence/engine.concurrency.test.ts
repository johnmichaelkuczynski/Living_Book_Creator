import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "../db";
import {
  coherenceArtifacts,
  coherenceJobUnits,
  coherenceJobs,
  documentSegments,
  documents,
} from "@shared/schema";
import { CoherenceEngine, releaseRecoverableJobs, RUNNER_HEARTBEAT_MS } from "./engine";

async function run() {
  const source = "A bounded source document for the multi-instance runner lease test.";
  const [document] = await db.insert(documents).values({
    filename: `runner-lease-${Date.now()}.txt`,
    originalName: "runner-lease-test.txt",
    fileType: "text/plain",
    fileSize: source.length,
    content: source,
    totalWords: source.split(/\s+/).length,
  }).returning();

  try {
    const [segment] = await db.insert(documentSegments).values({
      documentId: document.id,
      segmentIndex: 0,
      text: source,
      wordCount: source.split(/\s+/).length,
      startOffset: 0,
      endOffset: source.length,
      checksum: "runner-lease-test-segment",
    }).returning();
    const [job] = await db.insert(coherenceJobs).values({
      documentId: document.id,
      operation: "summary",
      provider: "openai",
      hierarchy: { direct: true, maxOrder: 0 },
      progress: { completed: 0, total: 1, phase: "planned", warnings: [], driftAlerts: [] },
    }).returning();
    await db.insert(coherenceJobUnits).values({
      jobId: job.id,
      unitIndex: 0,
      order: 0,
      segmentIds: [segment.id],
      inputChecksum: segment.checksum,
    });

    let providerCalls = 0;
    let releaseProvider!: () => void;
    const providerGate = new Promise<void>(resolve => { releaseProvider = resolve; });
    let firstProviderCall!: () => void;
    const providerStarted = new Promise<void>(resolve => { firstProviderCall = resolve; });
    const fakeChat = async () => {
      providerCalls += 1;
      firstProviderCall();
      await providerGate;
      return "One durable final artifact.";
    };
    const firstInstance = new CoherenceEngine("openai", fakeChat);
    const secondInstance = new CoherenceEngine("openai", fakeChat);

    const firstRun = firstInstance.run(job.id);
    await providerStarted;
    const [leased] = await db.select().from(coherenceJobs).where(eq(coherenceJobs.id, job.id));
    assert.ok(leased.runnerToken, "the active runner owns a token");
    assert.ok(leased.runnerHeartbeatAt, "the active runner records a heartbeat");
    assert.ok(leased.runnerLeaseExpiresAt && leased.runnerLeaseExpiresAt > new Date(), "the active runner lease has not expired");
    await new Promise(resolve => setTimeout(resolve, RUNNER_HEARTBEAT_MS + 250));
    const [renewed] = await db.select().from(coherenceJobs).where(eq(coherenceJobs.id, job.id));
    assert.ok(
      renewed.runnerHeartbeatAt && leased.runnerHeartbeatAt && renewed.runnerHeartbeatAt > leased.runnerHeartbeatAt,
      "the active runner renews its heartbeat during provider work",
    );

    const secondRun = secondInstance.run(job.id);
    await new Promise(resolve => setTimeout(resolve, 25));
    assert.equal(providerCalls, 1, "only one server instance may call the provider");

    releaseProvider();
    await Promise.all([firstRun, secondRun]);

    const artifacts = await db.select().from(coherenceArtifacts).where(and(
      eq(coherenceArtifacts.jobId, job.id),
      eq(coherenceArtifacts.kind, "final"),
    ));
    const [completed] = await db.select().from(coherenceJobs).where(eq(coherenceJobs.id, job.id));
    assert.equal(providerCalls, 1, "provider work is not duplicated");
    assert.equal(artifacts.length, 1, "the final artifact is not duplicated");
    assert.equal(completed.finalArtifactId, artifacts[0].id, "the job points to the sole final artifact");
    assert.equal(completed.status, "complete");
    assert.equal(completed.runnerToken, null, "the completed runner releases its token");
    assert.equal(completed.runnerLeaseExpiresAt, null, "the completed runner releases its lease");

    const [staleJob] = await db.insert(coherenceJobs).values({
      documentId: document.id,
      operation: "summary",
      provider: "openai",
      hierarchy: { direct: true, maxOrder: 0 },
      progress: { completed: 0, total: 1, phase: "planned", warnings: [], driftAlerts: [] },
    }).returning();
    await db.insert(coherenceJobUnits).values({
      jobId: staleJob.id,
      unitIndex: 0,
      order: 0,
      segmentIds: [segment.id],
      inputChecksum: segment.checksum,
    });
    let releaseStaleProvider!: () => void;
    let staleProviderStarted!: () => void;
    let staleProviderCalls = 0;
    const staleProviderGate = new Promise<void>(resolve => { releaseStaleProvider = resolve; });
    const staleProviderCall = new Promise<void>(resolve => { staleProviderStarted = resolve; });
    const staleChat = async () => {
      staleProviderCalls += 1;
      staleProviderStarted();
      await staleProviderGate;
      return "This stale result must not persist.";
    };
    const staleRun = new CoherenceEngine("openai", staleChat).run(staleJob.id);
    await staleProviderCall;
    await db.update(coherenceJobs).set({
      runnerLeaseExpiresAt: new Date(Date.now() - 1_000),
    }).where(eq(coherenceJobs.id, staleJob.id));
    await new CoherenceEngine("openai", staleChat).run(staleJob.id);
    assert.equal(staleProviderCalls, 1, "takeover does not reissue an ambiguous in-flight provider request");
    releaseStaleProvider();
    await staleRun;
    const staleArtifacts = await db.select().from(coherenceArtifacts).where(eq(coherenceArtifacts.jobId, staleJob.id));
    const [replacedJob] = await db.select().from(coherenceJobs).where(eq(coherenceJobs.id, staleJob.id));
    assert.equal(staleArtifacts.length, 0, "a stale runner cannot persist provider output");
    assert.equal(replacedJob.status, "failed", "ambiguous provider work stops for an explicit user retry");
    assert.match(replacedJob.error ?? "", /may still be in flight/, "the failed job explains why automatic recovery stopped");

    const [errorJob] = await db.insert(coherenceJobs).values({
      documentId: document.id,
      operation: "summary",
      provider: "openai",
      hierarchy: { direct: true, maxOrder: 0 },
      progress: { completed: 0, total: 1, phase: "planned", warnings: [], driftAlerts: [] },
    }).returning();
    await db.insert(coherenceJobUnits).values({
      jobId: errorJob.id,
      unitIndex: 0,
      order: 0,
      segmentIds: [segment.id],
      inputChecksum: segment.checksum,
    });
    let errorProviderCalls = 0;
    const retryEngine = new CoherenceEngine("openai", async () => {
      errorProviderCalls += 1;
      if (errorProviderCalls === 1) throw new Error("ambiguous provider transport failure");
      return "Explicit retry result.";
    });
    await retryEngine.run(errorJob.id);
    const [failedProviderJob] = await db.select().from(coherenceJobs).where(eq(coherenceJobs.id, errorJob.id));
    assert.equal(failedProviderJob.status, "failed");
    assert.ok(failedProviderJob.providerCallKey, "provider errors retain the durable dispatch marker");
    await retryEngine.run(errorJob.id);
    assert.equal(errorProviderCalls, 1, "automatic rerun cannot dispatch a failed ambiguous request");
    await retryEngine.resume(errorJob.id);
    for (let attempt = 0; attempt < 100; attempt++) {
      const [candidate] = await db.select().from(coherenceJobs).where(eq(coherenceJobs.id, errorJob.id));
      if (candidate.status === "complete") break;
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    const [retriedProviderJob] = await db.select().from(coherenceJobs).where(eq(coherenceJobs.id, errorJob.id));
    assert.equal(errorProviderCalls, 2, "explicit resume authorizes exactly one new provider dispatch");
    assert.equal(retriedProviderJob.status, "complete");
    assert.equal(retriedProviderJob.providerCallKey, null, "successful explicit retry clears the dispatch marker");

    const recoveryNow = new Date();
    const [activeRecoveryJob] = await db.insert(coherenceJobs).values({
      documentId: document.id,
      operation: "summary",
      provider: "openai",
      status: "planned",
      cancelRequested: true,
      runnerToken: randomUUID(),
      runnerHeartbeatAt: recoveryNow,
      runnerLeaseExpiresAt: new Date(recoveryNow.getTime() + 60_000),
      hierarchy: {},
      progress: {},
    }).returning();
    const [expiredRecoveryJob] = await db.insert(coherenceJobs).values({
      documentId: document.id,
      operation: "summary",
      provider: "openai",
      status: "planned",
      cancelRequested: true,
      runnerToken: randomUUID(),
      runnerHeartbeatAt: new Date(recoveryNow.getTime() - 120_000),
      runnerLeaseExpiresAt: new Date(recoveryNow.getTime() - 60_000),
      hierarchy: {},
      progress: {},
    }).returning();
    const recoverable = await releaseRecoverableJobs(recoveryNow);
    const [activeAfterRecovery] = await db.select().from(coherenceJobs).where(eq(coherenceJobs.id, activeRecoveryJob.id));
    const [expiredAfterRecovery] = await db.select().from(coherenceJobs).where(eq(coherenceJobs.id, expiredRecoveryJob.id));
    assert.ok(!recoverable.some(item => item.id === activeRecoveryJob.id), "recovery leaves an active lease alone");
    assert.ok(recoverable.some(item => item.id === expiredRecoveryJob.id), "recovery identifies an expired lease");
    assert.ok(activeAfterRecovery.runnerToken, "recovery does not clear an active runner token");
    assert.equal(expiredAfterRecovery.runnerToken, null, "recovery clears a demonstrably expired runner token");
    console.log("coherence multi-instance lease test passed");
  } finally {
    const jobs = await db.select({ id: coherenceJobs.id }).from(coherenceJobs).where(eq(coherenceJobs.documentId, document.id));
    if (jobs.length) {
      await db.delete(coherenceJobs).where(eq(coherenceJobs.documentId, document.id));
    }
    await db.delete(documentSegments).where(eq(documentSegments.documentId, document.id));
    await db.delete(documents).where(eq(documents.id, document.id));
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});