import assert from "node:assert/strict";
import crypto from "node:crypto";
import express from "express";
import { Pool, neonConfig } from "@neondatabase/serverless";
import ws from "ws";
import { superSha256 } from "./helpers";
import {
  ensureSuperFunctionsSchema,
  persistPositionsCheckpoint,
  persistPositionsFinal,
  positionsCheckpointHash,
  registerSuperFunctionsTractatusRoutes,
  settlePositionsRunError,
} from "./tractatus";

neonConfig.webSocketConstructor = ws;
const connectionString = process.env.NEON_DATABASE_URL;
assert.ok(connectionString, "NEON_DATABASE_URL is required for positions integration tests");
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
const sourceId = crypto.randomUUID();
const token = "b".repeat(64);
const ownerHash = superSha256(token);
const chunks = [
  { id: crypto.randomUUID(), ordinal: 3, content: "First.", hash: superSha256("First.") },
  { id: crypto.randomUUID(), ordinal: 9, content: "Second.", hash: superSha256("Second.") },
];
let jobId = "";
const setWorker = (owner: string) => db.query(
  `UPDATE super_jobs SET status='running',function_state='positions_v2_running',
   lease_owner=$2,lease_until=now()+interval '10 minutes',pause_requested=false,cancel_requested=false WHERE id=$1`,
  [jobId, owner],
);
const checkpoint = (index: number, positionsText: string) => ({
  chunkId: chunks[index].id,
  ordinal: chunks[index].ordinal,
  inputHash: positionsCheckpointHash(chunks[index].hash),
  sourceContentHash: chunks[index].hash,
  positionsText,
});

try {
  await db.query(
    `INSERT INTO super_sources(id,owner_hash,filename,mime_type,file_size,normalized_text,original_hash,source_hash,word_count)
     VALUES($1,$2,'positions-test.txt','text/plain',1,'source',$3,$4,2)`,
    [sourceId, ownerHash, crypto.randomUUID(), crypto.randomUUID()],
  );
  for (const chunk of chunks) await db.query(
    `INSERT INTO super_chunks(id,source_id,ordinal,start_offset,end_offset,content,content_hash,word_count)
     VALUES($1,$2,$3,$4,$5,$6,$7,1)`,
    [chunk.id, sourceId, chunk.ordinal, chunk.ordinal, chunk.ordinal + 1, chunk.content, chunk.hash],
  );
  const response = await fetch(`${apiBase}/jobs`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ sourceId, chunkIds: [chunks[1].id, chunks[0].id], functionType: "positions" }),
  });
  assert.equal(response.status, 201);
  const created = await response.json() as any;
  assert.ok(
    ["positions_v2_queued", "positions_v2_running"].includes(created.job.functionState),
    `unexpected Positions state ${created.job.functionState}`,
  );
  assert.equal(created.job.modelCallBound, 6);
  assert.deepEqual(created.job.selectedChunkIds, [chunks[0].id, chunks[1].id]);
  jobId = created.job.id;
  await setWorker("positions-worker-a");
  await db.query("UPDATE super_jobs SET lease_until=now()-interval '1 second' WHERE id=$1", [jobId]);
  assert.equal(await settlePositionsRunError(jobId, "positions-worker-a", "worker lease lost"), false);
  const recoverable = (await db.query(
    "SELECT status,function_state,lease_owner FROM super_jobs WHERE id=$1", [jobId],
  )).rows[0];
  assert.equal(recoverable.status, "running");
  assert.equal(recoverable.function_state, "positions_v2_running");
  assert.equal(recoverable.lease_owner, "positions-worker-a");
  await setWorker("positions-worker-a");
  const poison = checkpoint(0, "A | claim | topic");
  poison.inputHash = positionsCheckpointHash("wrong");
  await assert.rejects(persistPositionsCheckpoint(jobId, "positions-worker-a", poison), /canonical selected source section/);
  await persistPositionsCheckpoint(jobId, "positions-worker-a", checkpoint(0, ""));
  await persistPositionsCheckpoint(jobId, "positions-worker-a", checkpoint(0, "A | mutation | rejected"));
  let result = (await db.query("SELECT * FROM super_positions_results WHERE job_id=$1", [jobId])).rows[0];
  assert.equal(result.formatted_text, "No positions found in the selected sections.");
  await setWorker("positions-worker-b");
  await assert.rejects(persistPositionsCheckpoint(jobId, "positions-worker-a", checkpoint(1, "B | stale | later")), /worker lease lost/);
  await persistPositionsCheckpoint(jobId, "positions-worker-b", checkpoint(1, "B | second claim | conclusion"));
  result = (await db.query("SELECT * FROM super_positions_results WHERE job_id=$1", [jobId])).rows[0];
  assert.equal(result.formatted_text, "1. B | second claim | conclusion");
  await persistPositionsFinal(jobId, "positions-worker-b", 2);
  result = (await db.query("SELECT * FROM super_positions_results WHERE job_id=$1", [jobId])).rows[0];
  assert.equal(result.result_status, "final");
  await setWorker("positions-worker-c");
  await persistPositionsCheckpoint(jobId, "positions-worker-c", checkpoint(1, "B | late mutation | rejected"));
  result = (await db.query("SELECT * FROM super_positions_results WHERE job_id=$1", [jobId])).rows[0];
  assert.equal(result.result_status, "final");
  assert.equal(result.formatted_text, "1. B | second claim | conclusion");
} finally {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.super_allow_document_delete','true',true)");
    await client.query("DELETE FROM super_sources WHERE id=$1", [sourceId]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    server.close();
    client.release();
    await db.end();
  }
}

console.log("positions persistence integration tests passed");