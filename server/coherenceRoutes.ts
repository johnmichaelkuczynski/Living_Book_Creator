import type { Express, Request, Response } from "express";
import { z } from "zod";
import { asc, eq } from "drizzle-orm";
import { db } from "./db";
import { coherenceArtifacts, documents, documentSegments, tractatusArchives, tractatusTiers } from "@shared/schema";
import { CoherenceEngine, operationSchema } from "./coherence/engine";
import type { CoherenceProvider } from "./coherence/providerRouter";
import { storage } from "./storage";

const provider = z.enum(["openai", "anthropic", "deepseek", "perplexity", "grok"]).default("openai");
const startSchema = z.object({ documentId: z.number().int().positive(), operation: operationSchema, instructions: z.string().max(100_000).optional().default(""), provider });
const idSchema = z.string().uuid();
const engineFor = (name: CoherenceProvider) => new CoherenceEngine(name);
async function documentText(documentId: number) {
  const document = await storage.getDocument(documentId);
  if (!document) throw new Error("Document not found.");
  const segments = await db.select({ id: documentSegments.id }).from(documentSegments).where(eq(documentSegments.documentId, documentId));
  if (segments.length) return "";
  if (!document.content.trim()) throw new Error("Document has no extractable text.");
  return document.content;
}
function fail(res: Response, error: unknown) { res.status(400).json({ error: error instanceof Error ? error.message : "Invalid coherence request." }); }

/** Call from server/routes.ts: registerCoherenceRoutes(app). */
export function registerCoherenceRoutes(app: Express) {
  const frontend = z.object({ operation: z.string(), scope: z.union([z.object({ type: z.literal("whole") }), z.object({ type: z.literal("range"), fromSegment: z.number().int().positive(), toSegment: z.number().int().positive() })]).default({ type: "whole" }), instruction: z.string().max(100_000).optional().default(""), provider });
  const translate = (value: string) => operationSchema.parse(value === "document-chat" ? "chat" : value === "tractatus-tree" ? "tractatus" : value);
  const scopeFor = (scope: z.infer<typeof frontend>["scope"]) => scope.type === "range" ? (scope.toSegment < scope.fromSegment ? (() => { throw new Error("Range end must be at or after range start."); })() : { fromSegment: scope.fromSegment, toSegment: scope.toSegment }) : undefined;
  const composite = z.object({
    documentIds: z.array(z.number().int().positive()).min(2).max(4),
    operation: z.string().default("synthesize"),
    instruction: z.string().max(100_000).optional().default(""),
    provider,
  });
  app.post("/api/coherence/compare/plan", async (req, res) => {
    try {
      const body = composite.parse(req.body);
      res.json(await engineFor(body.provider).planComposite(body.documentIds));
    } catch (e) { fail(res, e); }
  });
  app.post("/api/coherence/compare", async (req, res) => {
    try {
      const body = composite.parse(req.body);
      const job = await engineFor(body.provider).startComposite(body.documentIds, translate(body.operation), body.instruction, body.provider);
      res.status(202).json(await engineFor(body.provider).status(job.id));
    } catch (e) { fail(res, e); }
  });
  app.post("/api/documents/:documentId/coherence/plan", async (req, res) => {
    try {
      const documentId = z.coerce.number().int().positive().parse(req.params.documentId), body = frontend.parse(req.body);
      const { drafts: _internalDrafts, ...answer } = await new CoherenceEngine().plan(documentId, await documentText(documentId), scopeFor(body.scope));
      res.json(answer);
    } catch (e) { fail(res, e); }
  });
  app.post("/api/documents/:documentId/coherence", async (req, res) => {
    try { const documentId = z.coerce.number().int().positive().parse(req.params.documentId), body = frontend.parse(req.body), operation = translate(body.operation); const job = await engineFor(body.provider).start(documentId, await documentText(documentId), operation, body.instruction, body.provider, scopeFor(body.scope)); res.status(202).json(await engineFor(body.provider).status(job.id)); } catch (e) { fail(res, e); }
  });
  app.post("/api/coherence/plan", async (req, res) => {
    try {
      const body = startSchema.pick({ documentId: true }).parse(req.body); const text = await documentText(body.documentId);
      const { drafts: _internalDrafts, ...answer } = await new CoherenceEngine().plan(body.documentId, text);
      res.json(answer);
    } catch (e) { fail(res, e); }
  });
  app.post("/api/coherence/start", async (req, res) => {
    try { const body = startSchema.parse(req.body); const text = await documentText(body.documentId); const job = await engineFor(body.provider).start(body.documentId, text, body.operation, body.instructions, body.provider); res.status(202).json(job); } catch (e) { fail(res, e); }
  });
  app.post("/api/documents/:documentId/query", convenience("query"));
  app.post("/api/documents/:documentId/tractatus", convenience("tractatus"));
  app.get("/api/coherence/:jobId/status", async (req, res) => {
    try { res.json(await new CoherenceEngine().status(idSchema.parse(req.params.jobId))); } catch (e) { fail(res, e); }
  });
  app.get("/api/coherence/jobs/:jobId", async (req, res) => { try { res.json(await new CoherenceEngine().status(idSchema.parse(req.params.jobId))); } catch (e) { fail(res, e); } });
  app.get("/api/coherence/:jobId/events", async (req, res) => {
    try {
      const id = idSchema.parse(req.params.jobId); res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
      const send = async () => res.write(`event: status\ndata: ${JSON.stringify(await new CoherenceEngine().status(id))}\n\n`);
      await send(); const timer = setInterval(() => void send(), 1500); req.on("close", () => clearInterval(timer));
    } catch (e) { if (!res.headersSent) fail(res, e); else res.end(); }
  });
  app.post("/api/coherence/:jobId/cancel", async (req, res) => { try { const id = idSchema.parse(req.params.jobId); await new CoherenceEngine().cancel(id); res.status(202).json({ jobId: id, status: "cancelling" }); } catch (e) { fail(res, e); } });
  app.post("/api/coherence/jobs/:jobId/cancel", async (req, res) => { try { const id = idSchema.parse(req.params.jobId); await new CoherenceEngine().cancel(id); res.json(await new CoherenceEngine().status(id)); } catch (e) { fail(res, e); } });
  app.post("/api/coherence/:jobId/resume", async (req, res) => { try { const id = idSchema.parse(req.params.jobId); await new CoherenceEngine().resume(id); res.status(202).json({ jobId: id, status: "planned" }); } catch (e) { fail(res, e); } });
  app.post("/api/coherence/jobs/:jobId/resume", async (req, res) => { try { const id = idSchema.parse(req.params.jobId); await new CoherenceEngine().resume(id); res.json(await new CoherenceEngine().status(id)); } catch (e) { fail(res, e); } });
  app.post("/api/coherence/:jobId/audit", async (req, res) => { try { const id = idSchema.parse(req.params.jobId); const body = z.object({ text: z.string().min(1).max(1_000_000) }).parse(req.body); res.json(await new CoherenceEngine().audit(id, body.text)); } catch (e) { fail(res, e); } });
  app.get("/api/coherence/jobs/:jobId/tractatus", async (req, res) => {
    try { const id = idSchema.parse(req.params.jobId); await new CoherenceEngine().status(id); res.json(await db.select().from(tractatusTiers).where(eq(tractatusTiers.jobId, id)).orderBy(asc(tractatusTiers.tier))); } catch (e) { fail(res, e); }
  });
  app.get("/api/coherence/jobs/:jobId/tractatus/archives", async (req, res) => {
    try { const id = idSchema.parse(req.params.jobId); await new CoherenceEngine().status(id); res.json(await db.select().from(tractatusArchives).where(eq(tractatusArchives.jobId, id)).orderBy(asc(tractatusArchives.createdAt))); } catch (e) { fail(res, e); }
  });
  app.get("/api/coherence/jobs/:jobId/artifacts", async (req, res) => {
    try {
      const id = idSchema.parse(req.params.jobId);
      await new CoherenceEngine().status(id);
      const limit = z.coerce.number().int().min(1).max(250).catch(100).parse(req.query.limit);
      res.json(await db.select().from(coherenceArtifacts).where(eq(coherenceArtifacts.jobId, id)).orderBy(asc(coherenceArtifacts.createdAt)).limit(limit));
    } catch (e) { fail(res, e); }
  });
}
function convenience(operation: z.infer<typeof operationSchema>) {
  return async (req: Request, res: Response) => {
    try { const documentId = z.coerce.number().int().positive().parse(req.params.documentId); const body = z.object({ instructions: z.string().max(100_000).optional().default(""), provider }).parse(req.body); const job = await engineFor(body.provider).start(documentId, await documentText(documentId), operation, body.instructions, body.provider); res.status(202).json(job); } catch (e) { fail(res, e); }
  };
}