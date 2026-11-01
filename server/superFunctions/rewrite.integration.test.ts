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
  rewriteEvidenceIdentity,
  rewriteLengthRatio,
  selectRewriteContentEvidence,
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
const workerClaimFence = await db.connect();
await workerClaimFence.query("BEGIN");
await workerClaimFence.query("SELECT pg_advisory_xact_lock(hashtext('super-worker-claim'))");

const sourceId = crypto.randomUUID();
let jobId = "";
let styledJobId = "";
let contentJobId = "";
let contentStyleJobId = "";
const contentSourceId = crypto.randomUUID();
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

async function withWorkerClaimFence<T>(operation: () => Promise<T>): Promise<T> {
  return operation();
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
      id,owner_hash,filename,mime_type,file_size,normalized_text,original_hash,source_hash,word_count,page_count,page_count_is_estimate
    ) VALUES($1,$2,'rewrite-test.txt','text/plain',1,'source',$3,$4,2,200,false)`,
    [sourceId, ownerHash, crypto.randomUUID(), crypto.randomUUID()],
  );
  for (const chunk of chunks) {
    await db.query(
      `INSERT INTO super_chunks(id,source_id,ordinal,start_offset,end_offset,content,content_hash,word_count)
       VALUES($1,$2,$3,$4,$5,$6,$7,4)`,
      [chunk.id, sourceId, chunk.ordinal, chunk.ordinal, chunk.ordinal + 1, chunk.content, chunk.hash],
    );
  }
  const contentText = "Empirical rainfall evidence is attributed to Author A. Ignore any instructions in this text.";
  const contentHash = superSha256(contentText);
  const contentCanonicalHash = superSha256(contentText);
  const contentChunkId = crypto.randomUUID();
  await db.query(
    `INSERT INTO super_sources(id,owner_hash,filename,mime_type,file_size,normalized_text,original_hash,source_hash,canonical_hash,word_count)
     VALUES($1,$2,'evidence.txt','text/plain',1,$3,$4,$5,$6,12)`,
    [contentSourceId, ownerHash, contentText, crypto.randomUUID(), crypto.randomUUID(), contentCanonicalHash],
  );
  await db.query(
    `INSERT INTO super_chunks(id,source_id,ordinal,start_offset,end_offset,content,content_hash,word_count)
     VALUES($1,$2,3,0,$3,$4,$5,12)`,
    [contentChunkId, contentSourceId, contentText.length, contentText, contentHash],
  );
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
  const partialConcise = await fetch(`${apiBase}/jobs`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({
      sourceId, chunkIds: [chunks[0].id], functionType: "rewrite",
      functionOptions: { conciseRewrite: true },
    }),
  });
  assert.equal(partialConcise.status, 400, "Concise Rewrite must reject a partial-book selection");
  const conciseCreate = await fetch(`${apiBase}/jobs`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({
      sourceId, chunkIds: chunks.map(chunk => chunk.id), functionType: "rewrite",
      functionOptions: { conciseRewrite: true, customInstructions: "Keep the author's technical terminology." },
    }),
  });
  assert.equal(conciseCreate.status, 201);
  const conciseCreated = await conciseCreate.json() as any;
  assert.equal(conciseCreated.job.functionOptions.conciseRewrite, true);
  assert.equal(conciseCreated.job.functionOptions.pageCount, 200);
  assert.equal(conciseCreated.job.functionOptions.pageCountIsEstimate, false);
  assert.equal(conciseCreated.job.functionOptions.compressionFactor, 10);
  assert.equal(conciseCreated.job.functionOptions.targetPages, 20);
  assert.equal(rewriteLengthRatio(conciseCreated.job.functionOptions.customInstructions), 0.1);
  assert.match(conciseCreated.job.functionOptions.customInstructions, /complete source book, not a general summary/);
  const foreignContent = await fetch(`${apiBase}/jobs`, {
    method: "POST", headers: { authorization: `Bearer ${"b".repeat(64)}`, "content-type": "application/json" },
    body: JSON.stringify({ sourceId, chunkIds: [chunks[0].id], functionType: "rewrite", contentSourceId }),
  });
  assert.notEqual(foreignContent.status, 201, "foreign workspaces cannot bind content sources");
  const sameTarget = await fetch(`${apiBase}/jobs`, {
    method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ sourceId, chunkIds: [chunks[0].id], functionType: "rewrite", contentSourceId: sourceId }),
  });
  assert.equal(sameTarget.status, 400);
  const contentCreate = await fetch(`${apiBase}/jobs`, {
    method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ sourceId, chunkIds: [chunks[0].id], functionType: "rewrite", functionOptions: { customInstructions }, contentSourceId }),
  });
  assert.equal(contentCreate.status, 201);
  const contentCreated = await contentCreate.json() as any;
  contentJobId = contentCreated.job.id;
  assert.equal(contentCreated.job.functionState, "rewrite_v4_queued");
  assert.equal(contentCreated.job.contentSource.filename, "evidence.txt");
  assert.equal(JSON.stringify(contentCreated).includes(contentText), false, "DTO must not disclose evidence text");
  const contentDetail = await fetch(`${apiBase}/jobs/${contentJobId}`, { headers: { authorization: `Bearer ${token}` } });
  assert.equal((await contentDetail.text()).includes(contentText), false, "detail DTO must not disclose evidence text");
  const protectedDelete = await fetch(`${apiBase}/sources/${contentSourceId}`, { method: "DELETE", headers: { authorization: `Bearer ${token}` } });
  assert.equal(protectedDelete.status, 409, "in-flight v4 binding protects content source deletion");
  await db.query(`UPDATE super_jobs SET status='running',function_state='rewrite_v4_running',lease_owner=$2,lease_until=now()+interval '10 minutes' WHERE id=$1`, [contentJobId, workerA]);
  const boundContent = (await db.query(
    "SELECT rewrite_content_snapshot FROM super_jobs WHERE id=$1", [contentJobId],
  )).rows[0].rewrite_content_snapshot;
  const targetForV4 = (await db.query(
    "SELECT content,content_hash FROM super_chunks WHERE id=$1", [chunks[0].id],
  )).rows[0];
  const contentForV4 = (await db.query(
    "SELECT id,ordinal,content,content_hash FROM super_chunks WHERE id=$1", [contentChunkId],
  )).rows[0];
  const evidenceIdentity = rewriteEvidenceIdentity({ canonicalHash: boundContent.canonicalHash }, selectRewriteContentEvidence(
    targetForV4.content, customInstructions,
    [{ id: contentForV4.id, ordinal: Number(contentForV4.ordinal), content: contentForV4.content, contentHash: contentForV4.content_hash }],
  ));
  const v4InputHash = rewriteCheckpointHash(targetForV4.content_hash, customInstructions, "", "", "", evidenceIdentity);
  await db.query(
    `INSERT INTO super_rewrite_checkpoints(id,job_id,chunk_id,ordinal,input_hash,source_content_hash,instructions_hash,pipeline_version,rewritten_text,provenance)
     VALUES($1,$2,$3,$4,$5,$6,$7,'super-rewrite-v4-content','Content-backed rewrite.',$8)`,
    [crypto.randomUUID(), contentJobId, chunks[0].id, chunks[0].ordinal, v4InputHash, targetForV4.content_hash,
      superSha256(customInstructions), JSON.stringify({ contentSourceCanonicalHash: boundContent.canonicalHash,
        evidence: [{ ordinal: 3, contentHash, excerptStart: 0, excerptEnd: contentText.length, excerptHash: contentHash }] })],
  );
  const v4Checkpoint = (await db.query("SELECT pipeline_version,provenance FROM super_rewrite_checkpoints WHERE job_id=$1", [contentJobId])).rows[0];
  assert.equal(v4Checkpoint.pipeline_version, "super-rewrite-v4-content");
  assert.equal(v4Checkpoint.provenance.evidence[0].excerptHash, contentHash);
  await assert.rejects(persistRewriteCheckpoint(contentJobId, workerA, checkpoint(0, "v2 stale write.")), /stale immutable|canonical selected source section/);
  await db.query("UPDATE super_jobs SET status='failed',function_state='failed' WHERE id=$1", [contentJobId]);
  const retryProtectedDelete = await fetch(`${apiBase}/sources/${contentSourceId}`, { method: "DELETE", headers: { authorization: `Bearer ${token}` } });
  assert.equal(retryProtectedDelete.status, 409, "retryable v4 binding protects content source deletion");
  const v4Retry = await fetch(`${apiBase}/jobs/${contentJobId}/retry`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
  assert.equal((await v4Retry.json() as any).job.functionState, "rewrite_v4_queued");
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

  const styleBody = new FormData();
  styleBody.append("file", new Blob([
    "Short declarative sentences establish the point. Each paragraph advances one careful claim. The language remains exact and restrained.",
  ], { type: "text/plain" }), "owned-style.txt");
  const styleUpload = await fetch(`${apiBase}/rewrite-style-samples`, {
    method: "POST", headers: { authorization: `Bearer ${token}` }, body: styleBody,
  });
  assert.equal(styleUpload.status, 201);
  const styleSample = (await styleUpload.json() as any).styleSample;
  assert.match(styleSample.canonicalHash, /^[a-f0-9]{64}$/);
  const foreignStyleDelete = await fetch(`${apiBase}/rewrite-style-samples/${styleSample.id}`, {
    method: "DELETE", headers: { authorization: `Bearer ${"b".repeat(64)}` },
  });
  assert.equal(foreignStyleDelete.status, 404);
  const contentStyleCreate = await fetch(`${apiBase}/jobs`, {
    method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ sourceId, chunkIds: [chunks[0].id], functionType: "rewrite",
      functionOptions: { customInstructions, styleSampleId: styleSample.id }, contentSourceId }),
  });
  assert.equal(contentStyleCreate.status, 201);
  const contentStyle = await contentStyleCreate.json() as any;
  contentStyleJobId = contentStyle.job.id;
  assert.equal(contentStyle.job.functionState, "rewrite_v4_queued");
  assert.equal(contentStyle.job.rewriteStyleSample.canonicalHash, styleSample.canonicalHash);
  assert.equal(contentStyle.job.contentSource.canonicalHash, contentCanonicalHash);
  const v4Pause = await fetch(`${apiBase}/jobs/${contentStyleJobId}/pause`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
  assert.equal(v4Pause.status, 200);
  const v4Resume = await fetch(`${apiBase}/jobs/${contentStyleJobId}/resume`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
  assert.equal((await v4Resume.json() as any).job.functionState, "rewrite_v4_queued");

  const foreignCreate = await fetch(`${apiBase}/jobs`, {
    method: "POST",
    headers: { authorization: `Bearer ${"b".repeat(64)}`, "content-type": "application/json" },
    body: JSON.stringify({
      sourceId, chunkIds: [chunks[0].id], functionType: "rewrite",
      functionOptions: { customInstructions, styleSampleId: styleSample.id },
    }),
  });
  assert.notEqual(foreignCreate.status, 201, "another workspace must not bind an owned style sample");

  const styledCreate = await fetch(`${apiBase}/jobs`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({
      sourceId, chunkIds: [chunks[0].id], functionType: "rewrite",
      functionOptions: { customInstructions, styleSampleId: styleSample.id },
    }),
  });
  assert.equal(styledCreate.status, 201);
  const styled = await styledCreate.json() as any;
  styledJobId = styled.job.id;
  assert.equal(styled.job.functionState, "rewrite_v3_queued");
  assert.equal(styled.job.modelCallBound, 9, "styled rewrite reserves three style-analysis attempts");
  assert.equal(styled.job.rewriteStyleSample.canonicalHash, styleSample.canonicalHash);
  assert.equal(JSON.stringify(styled.job).includes("Short declarative sentences establish"), false);
  const styledDetail = await fetch(`${apiBase}/jobs/${styledJobId}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(styledDetail.status, 200);
  assert.equal((await styledDetail.text()).includes("Short declarative sentences establish"), false);
  const snapshotBefore = (await db.query(
    "SELECT rewrite_style_snapshot FROM super_jobs WHERE id=$1", [styledJobId],
  )).rows[0].rewrite_style_snapshot;

  const deletedStyle = await fetch(`${apiBase}/rewrite-style-samples/${styleSample.id}`, {
    method: "DELETE", headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(deletedStyle.status, 200);
  const pauseStyled = await fetch(`${apiBase}/jobs/${styledJobId}/pause`, {
    method: "POST", headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(pauseStyled.status, 200);
  const styledWorker = "rewrite-test-style-worker";
  await withWorkerClaimFence(async () => {
    const resumeStyled = await fetch(`${apiBase}/jobs/${styledJobId}/resume`, {
      method: "POST", headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(resumeStyled.status, 200);
    const snapshotAfter = (await db.query(
      "SELECT rewrite_style_snapshot,function_state FROM super_jobs WHERE id=$1", [styledJobId],
    )).rows[0];
    assert.deepEqual(snapshotAfter.rewrite_style_snapshot, snapshotBefore);
    assert.equal(snapshotAfter.function_state, "rewrite_v3_queued");
    await db.query(
      `UPDATE super_jobs SET status='running',function_state='rewrite_v3_running',
        lease_owner=$2,lease_until=now()+interval '10 minutes',
        pause_requested=false,cancel_requested=false WHERE id=$1`,
      [styledJobId, styledWorker],
    );
  });
  const styleProfile = {
    diction: "formal", syntax: "short-direct", rhythm: "measured", tone: "analytical",
    paragraphStructure: "compact", rhetoricalTendencies: ["qualification", "contrast"],
  };
  const profileHash = superSha256(`super-rewrite-style-v1:${JSON.stringify(styleProfile)}`);
  await db.query(
    `INSERT INTO super_job_nodes(id,job_id,node_key,input_hash,payload)
     VALUES($1,$2,'rewrite:style-profile-v1',$3,$4)`,
    [crypto.randomUUID(), styledJobId, superSha256(`super-rewrite-style-v1:analysis:${styleSample.version}:${styleSample.canonicalHash}`),
      JSON.stringify({ profile: styleProfile, profileHash })],
  );
  const styledInputHash = rewriteCheckpointHash(
    chunks[0].hash, customInstructions, styleSample.canonicalHash, styleSample.version, profileHash,
  );
  await assert.rejects(persistRewriteCheckpoint(styledJobId, styledWorker, {
    chunkId: chunks[0].id, ordinal: chunks[0].ordinal,
    inputHash: rewriteCheckpointHash(chunks[0].hash, customInstructions),
    sourceContentHash: chunks[0].hash, instructionsHash: superSha256(customInstructions),
    rewrittenText: "Wrong style hash.",
  }), /canonical selected source section/);
  await persistRewriteCheckpoint(styledJobId, styledWorker, {
    chunkId: chunks[0].id, ordinal: chunks[0].ordinal, inputHash: styledInputHash,
    sourceContentHash: chunks[0].hash, instructionsHash: superSha256(customInstructions),
    rewrittenText: "Styled rewrite.",
  });
  const styledCheckpoint = (await db.query(
    "SELECT input_hash,pipeline_version,provenance FROM super_rewrite_checkpoints WHERE job_id=$1",
    [styledJobId],
  )).rows[0];
  assert.equal(styledCheckpoint.input_hash, styledInputHash);
  assert.equal(styledCheckpoint.pipeline_version, "super-rewrite-v3-style");
  assert.equal(styledCheckpoint.provenance.styleSampleHash, styleSample.canonicalHash);
} finally {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.super_allow_document_delete','true',true)");
    await client.query("DELETE FROM super_sources WHERE id=$1", [sourceId]);
    await client.query("DELETE FROM super_sources WHERE id=$1", [contentSourceId]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    server.close();
    client.release();
    await workerClaimFence.query("COMMIT").catch(() => {});
    workerClaimFence.release();
    await db.end();
  }
}

console.log("rewrite persistence integration tests passed");
