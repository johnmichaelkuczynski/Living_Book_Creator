import assert from "node:assert/strict";
import crypto from "node:crypto";
import express from "express";
import { Pool, neonConfig } from "@neondatabase/serverless";
import ws from "ws";
import { superSha256 } from "./helpers";
import {
  ensureSuperFunctionsSchema,
  persistTractatusFinal,
  persistTractatusSnapshot,
  registerSuperFunctionsTractatusRoutes,
} from "./tractatus";

neonConfig.webSocketConstructor = ws;

const connectionString = process.env.NEON_DATABASE_URL;
assert.ok(connectionString, "NEON_DATABASE_URL is required for partial-tree integration tests");
const db = new Pool({ connectionString });
await ensureSuperFunctionsSchema();
const app = express();
app.use(express.json());
registerSuperFunctionsTractatusRoutes(app);
const server = app.listen(0);
await new Promise<void>((resolve, reject) => {
  server.once("listening", resolve);
  server.once("error", reject);
});
const address = server.address();
assert.ok(address && typeof address !== "string");
const apiBase = `http://127.0.0.1:${address.port}/api/super-functions/tractatus`;
const workerClaimFence = await db.connect();
await workerClaimFence.query("BEGIN");
await workerClaimFence.query("SELECT pg_advisory_xact_lock(hashtext('super-worker-claim'))");

const ids = {
  source: crypto.randomUUID(),
  interruptedSource: crypto.randomUUID(),
  job: crypto.randomUUID(),
  interruptedJob: crypto.randomUUID(),
};
const token = crypto.randomBytes(32).toString("hex");
const ownerHash = superSha256(token);
const snapshot = (label: string) => ({
  hierarchy: { title: label, statements: [] },
  levels: [],
  preservation: { assertions: [label], claims: [], sourceChunkIds: [] },
});

async function insertFixture(sourceId: string, jobId: string, leaseOwner: string) {
  await db.query(
    `INSERT INTO super_sources(
      id,owner_hash,filename,mime_type,file_size,normalized_text,original_hash,source_hash,word_count
    ) VALUES($1,$2,$3,'text/plain',1,'x',$4,$5,1)`,
    [sourceId, ownerHash, `${jobId}.txt`, crypto.randomUUID(), crypto.randomUUID()],
  );
  await db.query(
    `INSERT INTO super_jobs(
      id,owner_hash,source_id,status,phase,selected_chunk_ids,progress_total,
      lease_owner,lease_until,function_type,function_state
    ) VALUES($1,$2,$3,'running','mapping','{}',10,$4,now()+interval '10 minutes','tractatus','test_running')`,
    [jobId, ownerHash, sourceId, leaseOwner],
  );
}

async function saved(jobId = ids.job) {
  return (await db.query(
    "SELECT hierarchy,result_status,completed_section_count FROM super_results WHERE job_id=$1",
    [jobId],
  )).rows[0];
}

async function postAction(jobId: string, action: "pause" | "resume" | "cancel" | "retry") {
  const response = await fetch(`${apiBase}/jobs/${jobId}/${action}`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(response.status, 200, `${action} should succeed`);
  return await response.json() as any;
}

async function withWorkerClaimFence<T>(operation: () => Promise<T>): Promise<T> {
  return operation();
}

async function expireWhileResultBlocked(operation: () => Promise<unknown>) {
  const blocker = await db.connect();
  try {
    await db.query(
      "UPDATE super_jobs SET lease_until=now()+interval '2 seconds' WHERE id=$1",
      [ids.job],
    );
    await blocker.query("BEGIN");
    await blocker.query("SELECT job_id FROM super_results WHERE job_id=$1 FOR UPDATE", [ids.job]);
    const attemptedWrite = operation();
    const rejectedWrite = assert.rejects(attemptedWrite, /worker lease lost/);
    await new Promise(resolve => setTimeout(resolve, 2_500));
    await blocker.query("COMMIT");
    await rejectedWrite;
  } catch (error) {
    await blocker.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    blocker.release();
  }
}

try {
  await insertFixture(ids.source, ids.job, "worker-a");

  await persistTractatusSnapshot(ids.job, "worker-a", snapshot("five") as any, 5);
  await persistTractatusSnapshot(ids.job, "worker-a", snapshot("three") as any, 3);
  assert.equal((await saved()).completed_section_count, 5, "a lower partial count must not replace a higher count");
  assert.equal((await saved()).hierarchy.title, "five");

  const paused = await postAction(ids.job, "pause");
  assert.equal(paused.job.status, "running");
  assert.equal((await db.query("SELECT pause_requested FROM super_jobs WHERE id=$1", [ids.job])).rows[0].pause_requested, true);
  await assert.rejects(
    persistTractatusSnapshot(ids.job, "worker-a", snapshot("paused") as any, 6),
    /paused/,
  );
  assert.equal((await saved()).completed_section_count, 5);
  await db.query(
    "UPDATE super_jobs SET status='paused',lease_owner=null,lease_until=null WHERE id=$1",
    [ids.job],
  );
  await withWorkerClaimFence(async () => {
    const resumed = await postAction(ids.job, "resume");
    assert.equal(resumed.job.status, "queued");
    assert.equal((await db.query("SELECT pause_requested FROM super_jobs WHERE id=$1", [ids.job])).rows[0].pause_requested, false);
    await db.query(
      "UPDATE super_jobs SET status='running',function_state='test_running',lease_owner='worker-a',lease_until=now()+interval '10 minutes' WHERE id=$1",
      [ids.job],
    );
  });

  const cancelled = await postAction(ids.job, "cancel");
  assert.equal(cancelled.job.status, "running");
  assert.equal((await db.query("SELECT cancel_requested FROM super_jobs WHERE id=$1", [ids.job])).rows[0].cancel_requested, true);
  await assert.rejects(
    persistTractatusSnapshot(ids.job, "worker-a", snapshot("cancelled") as any, 6),
    /cancelled/,
  );
  assert.equal((await saved()).completed_section_count, 5);
  await db.query(
    "UPDATE super_jobs SET status='cancelled',lease_owner=null,lease_until=null WHERE id=$1",
    [ids.job],
  );
  await withWorkerClaimFence(async () => {
    const retried = await postAction(ids.job, "retry");
    assert.equal(retried.job.status, "queued");
    assert.equal(retried.job.attempt, 1);
    assert.equal((await db.query("SELECT cancel_requested FROM super_jobs WHERE id=$1", [ids.job])).rows[0].cancel_requested, false);
    await db.query(
      "UPDATE super_jobs SET status='running',function_state='test_running',lease_owner='worker-a',lease_until=now()+interval '10 minutes' WHERE id=$1",
      [ids.job],
    );
  });

  await expireWhileResultBlocked(() =>
    persistTractatusSnapshot(ids.job, "worker-a", snapshot("expired") as any, 6),
  );
  await db.query(
    "UPDATE super_jobs SET lease_until=now()+interval '10 minutes' WHERE id=$1",
    [ids.job],
  );
  await expireWhileResultBlocked(() =>
    persistTractatusFinal(ids.job, "worker-a", {
      ...snapshot("expired-final"), rootMemoryId: null, completedSectionCount: 10,
    }),
  );
  assert.equal((await saved()).result_status, "partial");
  assert.equal((await saved()).completed_section_count, 5);

  await db.query(
    `UPDATE super_jobs SET status='paused',lease_owner=null,lease_until=null,attempt=attempt+1 WHERE id=$1`,
    [ids.job],
  );
  await db.query(
    `UPDATE super_jobs SET status='running',function_state='test_running',lease_owner='worker-b',lease_until=now()+interval '10 minutes' WHERE id=$1`,
    [ids.job],
  );
  await assert.rejects(
    persistTractatusSnapshot(ids.job, "worker-a", snapshot("stale-worker") as any, 7),
    /worker lease lost/,
  );
  await persistTractatusSnapshot(ids.job, "worker-b", snapshot("recovered") as any, 6);
  assert.equal((await saved()).completed_section_count, 6, "retry must resume monotonically from the saved partial");

  await persistTractatusFinal(ids.job, "worker-b", {
    ...snapshot("final"), rootMemoryId: null, completedSectionCount: 10,
  });
  assert.equal((await saved()).result_status, "final");
  await db.query(
    `UPDATE super_jobs SET status='running',function_state='test_running',lease_owner='worker-c',lease_until=now()+interval '10 minutes' WHERE id=$1`,
    [ids.job],
  );
  await persistTractatusSnapshot(ids.job, "worker-c", snapshot("late-partial") as any, 11);
  assert.equal((await saved()).result_status, "final", "a partial write must never replace a final result");
  assert.equal((await saved()).hierarchy.title, "final");

  await insertFixture(ids.interruptedSource, ids.interruptedJob, "worker-interrupted");
  await persistTractatusSnapshot(ids.interruptedJob, "worker-interrupted", snapshot("api-partial") as any, 4);
  await db.query(
    "UPDATE super_jobs SET status='paused',pause_requested=true,lease_owner=null,lease_until=null WHERE id=$1",
    [ids.interruptedJob],
  );

  const response = await fetch(`${apiBase}/jobs/${ids.interruptedJob}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(response.status, 200);
  const body = await response.json() as any;
  assert.equal(body.job.status, "paused");
  assert.equal(body.result.result_status, "partial");
  assert.equal(body.result.completed_section_count, 4);
  assert.equal(body.result.hierarchy.title, "api-partial");
} finally {
  server.close();
  await db.query("DELETE FROM super_sources WHERE id=ANY($1::uuid[])", [[ids.source, ids.interruptedSource]]);
  await workerClaimFence.query("COMMIT").catch(() => {});
  workerClaimFence.release();
  await db.end();
}

console.log("partial-tree concurrency integration tests passed");