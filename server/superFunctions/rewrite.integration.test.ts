import assert from "node:assert/strict";
import crypto from "node:crypto";
import express from "express";
import { Pool, neonConfig } from "@neondatabase/serverless";
import ws from "ws";
import { superSha256 } from "./helpers";
import {
  ensureSuperFunctionsSchema,
  persistRewriteCheckpoint,
  persistRewriteFinal,
  registerSuperFunctionsTractatusRoutes,
  rewriteCheckpointHash,
} from "./tractatus";

neonConfig.webSocketConstructor = ws;
const connectionString = process.env.NEON_DATABASE_URL;
assert.ok(connectionString, "NEON_DATABASE_URL is required for rewrite integration tests");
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
let jobId = "";
const token = "a".repeat(64);
const ownerHash = superSha256(token);
const customInstructions = "Summarize rigorously while retaining all examples.";
const chunks = [
  { id: crypto.randomUUID(), ordinal: 2, content: "Earlier selected source section.", hash: superSha256("Earlier selected source section.") },
  { id: crypto.randomUUID(), ordinal: 8, content: "Later selected source section.", hash: superSha256("Later selected source section.") },
];
const workerA = "rewrite-test-worker-a";
const workerB = "rewrite-test-worker-b";

async function setWorker(owner: string) {
  await db.query(
    `UPDATE super_jobs SET status='running',function_state='rewrite_v2_running',
      lease_owner=$2,lease_until=now()+interval '10 minutes',
      pause_requested=false,cancel_requested=false WHERE id=$1`,
    [jobId, owner],
  );
}

function checkpoint(index: number, text: string) {
  const chunk = chunks[index];
  return {
    chunkId: chunk.id,
    ordinal: chunk.ordinal,
    inputHash: rewriteCheckpointHash(chunk.hash, customInstructions),
    sourceContentHash: chunk.hash,
    instructionsHash: superSha256(customInstructions),
    rewrittenText: text,
    provenance: { sourceOrdinal: chunk.ordinal },
  };
}

try {
  await db.query(
    `INSERT INTO super_sources(
      id,owner_hash,filename,mime_type,file_size,normalized_text,original_hash,source_hash,word_count
    ) VALUES($1,$2,'rewrite-test.txt','text/plain',1,'source',$3,$4,2)`,
    [sourceId, ownerHash, crypto.randomUUID(), crypto.randomUUID()],
  );
  for (const chunk of chunks) {
    await db.query(
      `INSERT INTO super_chunks(id,source_id,ordinal,start_offset,end_offset,content,content_hash,word_count)
       VALUES($1,$2,$3,$4,$5,$6,$7,4)`,
      [chunk.id, sourceId, chunk.ordinal, chunk.ordinal, chunk.ordinal + 1, chunk.content, chunk.hash],
    );
  }
  const create = await fetch(`${apiBase}/jobs`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({
      sourceId, chunkIds: [chunks[1].id, chunks[0].id], functionType: "rewrite",
      functionOptions: { customInstructions },
    }),
  });
  assert.equal(create.status, 201);
  const created = await create.json() as any;
  assert.equal(created.job.functionType, "rewrite");
  assert.equal(created.job.functionState, "rewrite_v2_queued");
  assert.equal(created.job.modelCallBound, 9);
  assert.deepEqual(created.job.functionOptions, { customInstructions });
  assert.deepEqual(created.job.selectedChunkIds, [chunks[0].id, chunks[1].id]);
  jobId = created.job.id;
  await setWorker(workerA);

  const poison = checkpoint(0, "Poisoned rewrite.");
  poison.instructionsHash = superSha256("alternate instructions");
  poison.inputHash = rewriteCheckpointHash(chunks[0].hash, "alternate instructions");
  await assert.rejects(persistRewriteCheckpoint(jobId, workerA, poison), /canonical selected source section/);
  await persistRewriteCheckpoint(jobId, workerA, checkpoint(0, "```markdown\nFirst rewrite.\n```"));
  await persistRewriteCheckpoint(jobId, workerA, checkpoint(0, "A conflicting duplicate must not mutate."));
  let result = (await db.query("SELECT * FROM super_rewrite_results WHERE job_id=$1", [jobId])).rows[0];
  assert.equal(result.completed_section_count, 1);
  assert.equal(result.formatted_text, "First rewrite.");

  await db.query("UPDATE super_jobs SET pause_requested=true WHERE id=$1", [jobId]);
  await assert.rejects(persistRewriteCheckpoint(jobId, workerA, checkpoint(1, "Paused write.")), /paused/);
  await db.query("UPDATE super_jobs SET pause_requested=false,cancel_requested=true WHERE id=$1", [jobId]);
  await assert.rejects(persistRewriteCheckpoint(jobId, workerA, checkpoint(1, "Cancelled write.")), /cancelled/);

  await setWorker(workerB);
  await assert.rejects(persistRewriteCheckpoint(jobId, workerA, checkpoint(1, "Stale write.")), /worker lease lost/);
  await persistRewriteCheckpoint(jobId, workerB, checkpoint(1, "Second rewrite."));
  result = (await db.query("SELECT * FROM super_rewrite_results WHERE job_id=$1", [jobId])).rows[0];
  assert.equal(result.completed_section_count, 2);
  assert.equal(result.formatted_text, "First rewrite.\n\nSecond rewrite.");

  await persistRewriteFinal(jobId, workerB, 2);
  result = (await db.query("SELECT * FROM super_rewrite_results WHERE job_id=$1", [jobId])).rows[0];
  assert.equal(result.result_status, "final");
  assert.equal(result.completed_section_count, 2);
  await setWorker("rewrite-test-worker-c");
  await persistRewriteCheckpoint(jobId, "rewrite-test-worker-c", checkpoint(1, "Late partial."));
  result = (await db.query("SELECT * FROM super_rewrite_results WHERE job_id=$1", [jobId])).rows[0];
  assert.equal(result.result_status, "final");
  assert.equal(result.formatted_text, "First rewrite.\n\nSecond rewrite.");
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

console.log("rewrite persistence integration tests passed");