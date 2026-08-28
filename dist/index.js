var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// shared/schema.ts
var schema_exports = {};
__export(schema_exports, {
  authSessions: () => authSessions,
  chatMessages: () => chatMessages,
  chatSessions: () => chatSessions,
  coherenceArtifacts: () => coherenceArtifacts,
  coherenceJobUnits: () => coherenceJobUnits,
  coherenceJobs: () => coherenceJobs,
  comparisonMessages: () => comparisonMessages,
  comparisonSessions: () => comparisonSessions,
  documentChunks: () => documentChunks,
  documentSegments: () => documentSegments,
  documents: () => documents,
  insertChatMessageSchema: () => insertChatMessageSchema,
  insertChatSessionSchema: () => insertChatSessionSchema,
  insertComparisonMessageSchema: () => insertComparisonMessageSchema,
  insertComparisonSessionSchema: () => insertComparisonSessionSchema,
  insertDocumentChunkSchema: () => insertDocumentChunkSchema,
  insertDocumentSchema: () => insertDocumentSchema,
  insertQuestionSetSchema: () => insertQuestionSetSchema,
  questionSets: () => questionSets,
  tractatusArchives: () => tractatusArchives,
  tractatusTiers: () => tractatusTiers,
  users: () => users
});
import { pgTable, text, serial, integer, boolean, timestamp, uuid, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
var users, authSessions, documents, documentChunks, chatSessions, comparisonSessions, comparisonMessages, chatMessages, insertDocumentSchema, insertChatSessionSchema, insertChatMessageSchema, insertComparisonSessionSchema, insertComparisonMessageSchema, insertDocumentChunkSchema, questionSets, insertQuestionSetSchema, documentSegments, coherenceJobs, coherenceJobUnits, coherenceArtifacts, tractatusTiers, tractatusArchives;
var init_schema = __esm({
  "shared/schema.ts"() {
    "use strict";
    users = pgTable("users", {
      id: serial("id").primaryKey(),
      googleSubject: text("google_subject"),
      email: text("email"),
      name: text("name").notNull(),
      pictureUrl: text("picture_url"),
      isGuest: boolean("is_guest").default(false).notNull(),
      generatedWords: integer("generated_words").default(0).notNull(),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
      updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
    }, (table) => [
      uniqueIndex("users_google_subject_unique").on(table.googleSubject),
      uniqueIndex("users_email_unique").on(table.email)
    ]);
    authSessions = pgTable("auth_sessions", {
      id: uuid("id").defaultRandom().primaryKey(),
      userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
      tokenHash: text("token_hash").notNull(),
      expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
      revokedAt: timestamp("revoked_at", { withTimezone: true }),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
      lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull()
    }, (table) => [
      uniqueIndex("auth_sessions_token_hash_unique").on(table.tokenHash),
      index("auth_sessions_user_expiry_idx").on(table.userId, table.expiresAt)
    ]);
    documents = pgTable("documents", {
      id: serial("id").primaryKey(),
      filename: text("filename").notNull(),
      originalName: text("original_name").notNull(),
      fileType: text("file_type").notNull(),
      fileSize: integer("file_size").notNull(),
      content: text("content").notNull(),
      isChunked: boolean("is_chunked").default(false).notNull(),
      chunkCount: integer("chunk_count").default(1).notNull(),
      totalWords: integer("total_words").notNull(),
      userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
      uploadedAt: timestamp("uploaded_at").defaultNow().notNull()
    });
    documentChunks = pgTable("document_chunks", {
      id: serial("id").primaryKey(),
      documentId: integer("document_id").references(() => documents.id, { onDelete: "cascade" }).notNull(),
      chunkIndex: integer("chunk_index").notNull(),
      content: text("content").notNull(),
      wordCount: integer("word_count").notNull(),
      startPosition: integer("start_position").notNull(),
      endPosition: integer("end_position").notNull(),
      isModified: boolean("is_modified").default(false).notNull(),
      timestamp: timestamp("timestamp").defaultNow().notNull()
    });
    chatSessions = pgTable("chat_sessions", {
      id: serial("id").primaryKey(),
      documentId: integer("document_id").references(() => documents.id, { onDelete: "cascade" }),
      userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
      createdAt: timestamp("created_at").defaultNow().notNull()
    });
    comparisonSessions = pgTable("comparison_sessions", {
      id: serial("id").primaryKey(),
      documentAId: integer("document_a_id").references(() => documents.id),
      documentBId: integer("document_b_id").references(() => documents.id),
      userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
      createdAt: timestamp("created_at").defaultNow().notNull()
    });
    comparisonMessages = pgTable("comparison_messages", {
      id: serial("id").primaryKey(),
      sessionId: integer("session_id").references(() => comparisonSessions.id, { onDelete: "cascade" }).notNull(),
      role: text("role").notNull(),
      // 'user' or 'assistant'
      content: text("content").notNull(),
      timestamp: timestamp("timestamp").defaultNow().notNull()
    });
    chatMessages = pgTable("chat_messages", {
      id: serial("id").primaryKey(),
      sessionId: integer("session_id").references(() => chatSessions.id, { onDelete: "cascade" }).notNull(),
      role: text("role").notNull(),
      // 'user' or 'assistant'
      content: text("content").notNull(),
      timestamp: timestamp("timestamp").defaultNow().notNull()
    });
    insertDocumentSchema = createInsertSchema(documents).omit({
      id: true,
      uploadedAt: true,
      isChunked: true,
      chunkCount: true,
      userId: true
    });
    insertChatSessionSchema = createInsertSchema(chatSessions).omit({
      id: true,
      createdAt: true,
      userId: true
    });
    insertChatMessageSchema = createInsertSchema(chatMessages).omit({
      id: true,
      timestamp: true
    });
    insertComparisonSessionSchema = createInsertSchema(comparisonSessions).omit({
      id: true,
      createdAt: true,
      userId: true
    });
    insertComparisonMessageSchema = createInsertSchema(comparisonMessages).omit({
      id: true,
      timestamp: true
    });
    insertDocumentChunkSchema = createInsertSchema(documentChunks).omit({
      id: true,
      timestamp: true
    });
    questionSets = pgTable("question_sets", {
      id: serial("id").primaryKey(),
      userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
      name: text("name").notNull(),
      questions: text("questions").array().notNull(),
      answerLength: text("answer_length").default("medium").notNull(),
      // 'brief', 'medium', 'detailed'
      depthLevel: text("depth_level").default("moderate").notNull(),
      // 'surface', 'moderate', 'deep'
      sophisticationLevel: text("sophistication_level").default("general").notNull(),
      // 'general', 'academic', 'expert'
      createdAt: timestamp("created_at").defaultNow().notNull(),
      updatedAt: timestamp("updated_at").defaultNow().notNull()
    });
    insertQuestionSetSchema = createInsertSchema(questionSets).omit({
      id: true,
      createdAt: true,
      updatedAt: true,
      userId: true
    });
    documentSegments = pgTable("document_segments", {
      id: uuid("id").defaultRandom().primaryKey(),
      documentId: integer("document_id").notNull().references(() => documents.id, { onDelete: "cascade" }),
      segmentIndex: integer("segment_index").notNull(),
      text: text("text").notNull(),
      wordCount: integer("word_count").notNull(),
      startOffset: integer("start_offset").notNull(),
      endOffset: integer("end_offset").notNull(),
      checksum: text("checksum").notNull(),
      heading: text("heading"),
      pageStart: integer("page_start"),
      pageEnd: integer("page_end"),
      metadata: jsonb("metadata").$type().default({}).notNull(),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
    }, (table) => [
      uniqueIndex("document_segments_document_index_unique").on(table.documentId, table.segmentIndex),
      index("document_segments_document_offset_idx").on(table.documentId, table.startOffset)
    ]);
    coherenceJobs = pgTable("coherence_jobs", {
      id: uuid("id").defaultRandom().primaryKey(),
      userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
      documentId: integer("document_id").notNull(),
      operation: text("operation").notNull(),
      provider: text("provider").notNull().default("openai"),
      status: text("status").notNull().default("planned"),
      instructions: text("instructions"),
      input: jsonb("input").$type().default({}).notNull(),
      skeleton: jsonb("skeleton").$type(),
      hierarchy: jsonb("hierarchy").$type().default({}).notNull(),
      progress: jsonb("progress").$type().default({}).notNull(),
      finalArtifactId: uuid("final_artifact_id"),
      error: text("error"),
      cancelRequested: boolean("cancel_requested").notNull().default(false),
      runnerToken: uuid("runner_token"),
      runnerLeaseExpiresAt: timestamp("runner_lease_expires_at", { withTimezone: true }),
      runnerHeartbeatAt: timestamp("runner_heartbeat_at", { withTimezone: true }),
      providerCallKey: text("provider_call_key"),
      providerCallStartedAt: timestamp("provider_call_started_at", { withTimezone: true }),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
      updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
    }, (table) => [
      index("coherence_jobs_document_status_idx").on(table.documentId, table.status),
      index("coherence_jobs_status_idx").on(table.status)
    ]);
    coherenceJobUnits = pgTable("coherence_job_units", {
      id: uuid("id").defaultRandom().primaryKey(),
      jobId: uuid("job_id").notNull().references(() => coherenceJobs.id, { onDelete: "cascade" }),
      unitIndex: integer("unit_index").notNull(),
      order: integer("hierarchy_order").notNull(),
      segmentIds: jsonb("segment_ids").$type().notNull(),
      status: text("status").notNull().default("pending"),
      attempts: integer("attempts").notNull().default(0),
      prompt: text("prompt"),
      inputChecksum: text("input_checksum").notNull(),
      outputArtifactId: uuid("output_artifact_id"),
      memoryApplied: boolean("memory_applied").notNull().default(false),
      error: text("error"),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
      updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
    }, (table) => [
      uniqueIndex("coherence_job_units_job_order_index_unique").on(table.jobId, table.order, table.unitIndex),
      index("coherence_job_units_job_status_idx").on(table.jobId, table.status)
    ]);
    coherenceArtifacts = pgTable("coherence_artifacts", {
      id: uuid("id").defaultRandom().primaryKey(),
      jobId: uuid("job_id").notNull().references(() => coherenceJobs.id, { onDelete: "cascade" }),
      unitId: uuid("unit_id").references(() => coherenceJobUnits.id, { onDelete: "set null" }),
      kind: text("kind").notNull(),
      inputKey: text("input_key"),
      content: text("content").notNull(),
      data: jsonb("data").$type().default({}).notNull(),
      checksum: text("checksum").notNull(),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
    }, (table) => [
      index("coherence_artifacts_job_kind_idx").on(table.jobId, table.kind),
      uniqueIndex("coherence_artifacts_unit_kind_unique").on(table.unitId, table.kind),
      uniqueIndex("coherence_artifacts_job_kind_input_unique").on(table.jobId, table.kind, table.inputKey)
    ]);
    tractatusTiers = pgTable("tractatus_tiers", {
      id: uuid("id").defaultRandom().primaryKey(),
      jobId: uuid("job_id").notNull().references(() => coherenceJobs.id, { onDelete: "cascade" }),
      jobType: text("job_type").notNull(),
      tier: integer("tier").notNull(),
      tree: jsonb("tree").$type().notNull(),
      nodeCount: integer("node_count").notNull().default(0),
      parentTierId: uuid("parent_tier_id"),
      compressionCount: integer("compression_count").notNull().default(0),
      lastUpdate: timestamp("last_update", { withTimezone: true }).defaultNow().notNull(),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
    }, (table) => [uniqueIndex("tractatus_tiers_job_type_tier_unique").on(table.jobId, table.jobType, table.tier)]);
    tractatusArchives = pgTable("tractatus_archives", {
      id: uuid("id").defaultRandom().primaryKey(),
      jobId: uuid("job_id").notNull().references(() => coherenceJobs.id, { onDelete: "cascade" }),
      jobType: text("job_type").notNull(),
      tier: integer("tier").notNull(),
      treeSnapshot: jsonb("tree_snapshot").$type().notNull(),
      nodeCountAtSnapshot: integer("node_count_at_snapshot").notNull(),
      reason: text("reason").notNull(),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
    }, (table) => [index("tractatus_archives_job_type_created_idx").on(table.jobId, table.jobType, table.createdAt)]);
  }
});

// server/db.ts
import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
var pool, db;
var init_db = __esm({
  "server/db.ts"() {
    "use strict";
    init_schema();
    neonConfig.webSocketConstructor = ws;
    if (!process.env.NEON_DATABASE_URL) {
      throw new Error("NEON_DATABASE_URL environment variable is not set");
    }
    pool = new Pool({ connectionString: process.env.NEON_DATABASE_URL });
    db = drizzle(pool, { schema: schema_exports });
  }
});

// server/coherence/chunker.ts
import { createHash } from "node:crypto";
function lastAtOrBefore(items, position) {
  let low = 0, high = items.length - 1, answer;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    if (items[middle].position <= position) {
      answer = items[middle];
      low = middle + 1;
    } else high = middle - 1;
  }
  return answer;
}
function chunkDocument(text2, targetWords = 650, minWords = 500, maxWords = 800) {
  if (!text2) return [];
  const pageBreaks = Array.from(text2.matchAll(/\f/g), (match) => ({ position: match.index }));
  const headings = Array.from(
    text2.matchAll(/^(?:#{1,6}\s+.+|[A-Z][A-Z0-9 :,\-]{3,})$/gm),
    (match) => ({ position: match.index, text: match[0].replace(/^#+\s*/, "").trim() })
  );
  const pageAt = (position) => {
    let low = 0, high = pageBreaks.length;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (pageBreaks[middle].position < position) low = middle + 1;
      else high = middle;
    }
    return low + 1;
  };
  const headingAt = (position) => lastAtOrBefore(headings, position)?.text;
  const pieces = [];
  const appendParagraph = (start, end) => {
    if (end <= start) return;
    const value = text2.slice(start, end);
    let cursor = start, wordsInPiece = 0;
    const tokenMatcher = /\S+(?:\s+|$)/g;
    let token;
    while ((token = tokenMatcher.exec(value)) !== null) {
      wordsInPiece++;
      if (wordsInPiece === maxWords) {
        const cut = start + token.index + token[0].length;
        pieces.push({ start: cursor, end: cut, words: wordsInPiece });
        cursor = cut;
        wordsInPiece = 0;
      }
    }
    if (cursor < end) pieces.push({ start: cursor, end, words: wordsInPiece });
  };
  const paragraphBoundary = /\n[ \t]*\n/g;
  let paragraphStart = 0, boundary;
  while ((boundary = paragraphBoundary.exec(text2)) !== null) {
    const paragraphEnd = boundary.index + boundary[0].length;
    appendParagraph(paragraphStart, paragraphEnd);
    paragraphStart = paragraphEnd;
  }
  appendParagraph(paragraphStart, text2.length);
  const result = [];
  let pending = [], pendingWords = 0;
  const flush = () => {
    if (!pending.length) return;
    const start = pending[0].start, end = pending[pending.length - 1].end, value = text2.slice(start, end);
    result.push({
      segmentIndex: result.length,
      text: value,
      wordCount: wordCount(value),
      startOffset: start,
      endOffset: end,
      checksum: checksum(value),
      heading: headingAt(start),
      pageStart: pageAt(start),
      pageEnd: pageAt(Math.max(start, end - 1)),
      metadata: {}
    });
    pending = [];
    pendingWords = 0;
  };
  for (const piece of pieces) {
    const words = piece.words;
    if (pending.length && pendingWords + words > maxWords && pendingWords >= minWords) flush();
    pending.push(piece);
    pendingWords += words;
    if (pendingWords >= targetWords) flush();
  }
  flush();
  return result;
}
function planHierarchy(segmentCount, fanout = 8) {
  if (segmentCount <= 1) return { direct: true, maxOrder: 0, units: [{ order: 0, unitIndex: 0, segmentIndexes: Array.from({ length: segmentCount }, (_, i) => i) }] };
  const units = Array.from({ length: segmentCount }, (_, i) => ({ order: 0, unitIndex: i, segmentIndexes: [i] }));
  let previous = Array.from({ length: segmentCount }, (_, i) => `s${i}`), order = 1;
  while (previous.length > 1) {
    const next = [];
    for (let start = 0; start < previous.length; start += fanout) {
      const group = previous.slice(start, start + fanout), unitIndex = next.length;
      units.push({ order, unitIndex, segmentIndexes: [], children: group });
      next.push(`o${order}:${unitIndex}`);
    }
    previous = next;
    order++;
  }
  return { direct: false, maxOrder: order - 1, units };
}
var wordCount, checksum;
var init_chunker = __esm({
  "server/coherence/chunker.ts"() {
    "use strict";
    wordCount = (value) => {
      let count = 0, match;
      const matcher = /\S+/g;
      while ((match = matcher.exec(value)) !== null) count++;
      return count;
    };
    checksum = (value) => createHash("sha256").update(value).digest("hex");
  }
});

// server/authContext.ts
import { AsyncLocalStorage } from "node:async_hooks";
function runAsUser(userId, callback) {
  return authStorage.run({ userId }, callback);
}
function currentUserId() {
  const userId = authStorage.getStore()?.userId;
  if (!userId) throw new Error("Authenticated user context is required");
  return userId;
}
function optionalUserId() {
  return authStorage.getStore()?.userId;
}
var authStorage;
var init_authContext = __esm({
  "server/authContext.ts"() {
    "use strict";
    authStorage = new AsyncLocalStorage();
  }
});

// server/storage.ts
import { and, asc, desc, eq, isNull } from "drizzle-orm";
var DatabaseStorage, storage;
var init_storage = __esm({
  "server/storage.ts"() {
    "use strict";
    init_schema();
    init_db();
    init_chunker();
    init_authContext();
    DatabaseStorage = class {
      async createDocument(insertDocument) {
        const userId = currentUserId();
        const segments = chunkDocument(insertDocument.content);
        return db.transaction(async (tx) => {
          const [document] = await tx.insert(documents).values({
            ...insertDocument,
            totalWords: wordCount(insertDocument.content),
            isChunked: segments.length > 1,
            chunkCount: Math.max(1, segments.length),
            userId
          }).returning();
          for (let offset = 0; offset < segments.length; offset += 250) {
            await tx.insert(documentSegments).values(
              segments.slice(offset, offset + 250).map((segment) => ({ ...segment, documentId: document.id }))
            );
          }
          return document;
        });
      }
      async getDocument(id) {
        const [document] = await db.select().from(documents).where(and(eq(documents.id, id), eq(documents.userId, currentUserId())));
        return document;
      }
      async getAllDocuments() {
        return db.select().from(documents).where(eq(documents.userId, currentUserId())).orderBy(desc(documents.uploadedAt));
      }
      async updateDocument(id, updates) {
        const { userId: _ignoredUserId, ...safeUpdates } = updates;
        const values = { ...safeUpdates };
        const owner = currentUserId();
        if (typeof updates.content === "string") {
          const segments = chunkDocument(updates.content);
          values.totalWords = wordCount(updates.content);
          values.isChunked = segments.length > 1;
          values.chunkCount = Math.max(1, segments.length);
          return db.transaction(async (tx) => {
            const [updatedDocument2] = await tx.update(documents).set(values).where(and(eq(documents.id, id), eq(documents.userId, owner))).returning();
            if (!updatedDocument2) throw new Error(`Document with id ${id} not found`);
            await tx.delete(documentSegments).where(eq(documentSegments.documentId, id));
            for (let offset = 0; offset < segments.length; offset += 250) {
              await tx.insert(documentSegments).values(
                segments.slice(offset, offset + 250).map((segment) => ({ ...segment, documentId: id }))
              );
            }
            return updatedDocument2;
          });
        }
        const [updatedDocument] = await db.update(documents).set(values).where(and(eq(documents.id, id), eq(documents.userId, owner))).returning();
        if (!updatedDocument) throw new Error(`Document with id ${id} not found`);
        return updatedDocument;
      }
      async createChatSession(insertSession) {
        const userId = currentUserId();
        const documentId = insertSession.documentId && insertSession.documentId > 0 ? insertSession.documentId : null;
        if (documentId && !await this.getDocument(documentId)) throw new Error("Document not found");
        const [session] = await db.insert(chatSessions).values({
          ...insertSession,
          documentId,
          userId
        }).returning();
        return session;
      }
      async getChatSession(id) {
        const [session] = await db.select().from(chatSessions).where(and(eq(chatSessions.id, id), eq(chatSessions.userId, currentUserId())));
        return session;
      }
      async getChatSessionByDocumentId(documentId) {
        const userId = currentUserId();
        const predicate = documentId > 0 ? and(eq(chatSessions.userId, userId), eq(chatSessions.documentId, documentId)) : and(eq(chatSessions.userId, userId), isNull(chatSessions.documentId));
        const [session] = await db.select().from(chatSessions).where(predicate).orderBy(desc(chatSessions.createdAt));
        return session;
      }
      async createChatMessage(insertMessage) {
        if (!await this.getChatSession(insertMessage.sessionId)) throw new Error("Chat session not found");
        const [message] = await db.insert(chatMessages).values(insertMessage).returning();
        return message;
      }
      async getChatMessages(sessionId) {
        if (!await this.getChatSession(sessionId)) return [];
        return db.select().from(chatMessages).where(eq(chatMessages.sessionId, sessionId)).orderBy(asc(chatMessages.timestamp));
      }
      async createComparisonSession(insertSession) {
        const userId = currentUserId();
        if (insertSession.documentAId && !await this.getDocument(insertSession.documentAId)) throw new Error("Document A not found");
        if (insertSession.documentBId && !await this.getDocument(insertSession.documentBId)) throw new Error("Document B not found");
        const [session] = await db.insert(comparisonSessions).values({
          documentAId: insertSession.documentAId ?? null,
          documentBId: insertSession.documentBId ?? null,
          userId
        }).returning();
        return session;
      }
      async getComparisonSession(id) {
        const [session] = await db.select().from(comparisonSessions).where(and(eq(comparisonSessions.id, id), eq(comparisonSessions.userId, currentUserId())));
        return session;
      }
      async updateComparisonSession(id, updates) {
        const { userId: _ignoredUserId, ...safeUpdates } = updates;
        if (safeUpdates.documentAId && !await this.getDocument(safeUpdates.documentAId)) throw new Error("Document A not found");
        if (safeUpdates.documentBId && !await this.getDocument(safeUpdates.documentBId)) throw new Error("Document B not found");
        const [session] = await db.update(comparisonSessions).set(safeUpdates).where(and(eq(comparisonSessions.id, id), eq(comparisonSessions.userId, currentUserId()))).returning();
        return session;
      }
      async createComparisonMessage(insertMessage) {
        if (!await this.getComparisonSession(insertMessage.sessionId)) throw new Error("Comparison session not found");
        const [message] = await db.insert(comparisonMessages).values(insertMessage).returning();
        return message;
      }
      async getComparisonMessages(sessionId) {
        if (!await this.getComparisonSession(sessionId)) return [];
        return db.select().from(comparisonMessages).where(eq(comparisonMessages.sessionId, sessionId)).orderBy(asc(comparisonMessages.timestamp));
      }
      async createQuestionSet(insertQuestionSet) {
        const [questionSet] = await db.insert(questionSets).values({ ...insertQuestionSet, userId: currentUserId() }).returning();
        return questionSet;
      }
      async getPublicQuestionSets() {
        return await db.select().from(questionSets).where(eq(questionSets.userId, currentUserId())).orderBy(desc(questionSets.createdAt));
      }
      async getQuestionSet(id) {
        const [questionSet] = await db.select().from(questionSets).where(and(eq(questionSets.id, id), eq(questionSets.userId, currentUserId())));
        return questionSet;
      }
      async updateQuestionSet(id, updates) {
        const { userId: _ignoredUserId, ...safeUpdates } = updates;
        const [updatedSet] = await db.update(questionSets).set({ ...safeUpdates, updatedAt: /* @__PURE__ */ new Date() }).where(and(eq(questionSets.id, id), eq(questionSets.userId, currentUserId()))).returning();
        if (!updatedSet) {
          throw new Error(`Question set with id ${id} not found`);
        }
        return updatedSet;
      }
      async deleteQuestionSet(id) {
        await db.delete(questionSets).where(and(eq(questionSets.id, id), eq(questionSets.userId, currentUserId())));
      }
    };
    storage = new DatabaseStorage();
  }
});

// server/services/openai.ts
var openai_exports = {};
__export(openai_exports, {
  chat: () => chat,
  generateChatResponse: () => generateChatResponse
});
import OpenAI from "openai";
async function generateChatResponse(userMessage, documentContent, conversationHistory) {
  try {
    console.log(`\u{1F916} OPENAI SERVICE - Generating response for: "${userMessage.substring(0, 50)}..."`);
    const requestId = Math.random().toString(36).substring(2, 8);
    console.log(`\u{1F511} OPENAI REQUEST ID: ${requestId}`);
    const systemPrompt = documentContent && documentContent.trim() ? `You are a professional academic writing assistant specializing in document analysis and educational content creation. The user has uploaded a document with the following content:

"""
${documentContent}
"""

CRITICAL FORMATTING REQUIREMENTS:
- Use double line breaks between sections for proper paragraph separation
- Create clear section headings followed by detailed content
- For study guides, structure as follows:

TITLE OF STUDY GUIDE

Overview
[Detailed overview content with proper paragraphs]

Key Concepts  
[Detailed concepts with explanations]

Main Arguments
[Detailed arguments with analysis]

Important Details
[Specific details and examples]

FORMATTING RULES:
- Use clear section titles
- Separate all paragraphs with double line breaks
- Use proper sentence structure and academic language
- Never use markdown symbols (**, ##, etc.)
- Structure content with clear headings and detailed explanations
- Make responses comprehensive and thorough` : `You are a professional academic writing assistant. You can assist with:

CRITICAL FORMATTING REQUIREMENTS:
- Use double line breaks between all sections and paragraphs
- Create clear section headings 
- Structure all responses with proper paragraph separation
- Use comprehensive, detailed explanations
- Never use markdown symbols (**, ##, etc.)
- Make responses thorough and academically rigorous

You excel at: writing essays, academic analysis, mathematical explanations, research assistance, and creating structured educational content.`;
    const messages = [
      { role: "system", content: systemPrompt },
      ...conversationHistory.map((msg) => ({
        role: msg.role,
        content: msg.content
      })),
      { role: "user", content: userMessage }
    ];
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages,
      max_tokens: 4e3,
      temperature: 0.7
    });
    const assistantMessage = response.choices[0]?.message?.content;
    if (!assistantMessage) {
      throw new Error("No response generated");
    }
    console.log(`\u2705 OPENAI RESPONSE (${requestId}): "${assistantMessage.substring(0, 100)}..."`);
    return { message: assistantMessage };
  } catch (error) {
    console.error("OpenAI API error:", error);
    return {
      message: "I apologize, but I'm having trouble processing your request right now. Please try again.",
      error: error instanceof Error ? error.message : "Unknown error"
    };
  }
}
async function chat(systemPrompt, userPrompt, options) {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      max_tokens: options?.max_tokens ?? 4e3,
      temperature: options?.temperature ?? 0.7
    });
    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("No response generated");
    }
    return content;
  } catch (error) {
    console.error("OpenAI chat error:", error);
    throw error;
  }
}
var openai;
var init_openai = __esm({
  "server/services/openai.ts"() {
    "use strict";
    openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY_ENV_VAR || "sk-placeholder"
    });
  }
});

// server/services/anthropic.ts
var anthropic_exports = {};
__export(anthropic_exports, {
  chat: () => chat2,
  generateChatResponse: () => generateChatResponse2
});
import Anthropic from "@anthropic-ai/sdk";
function getAnthropicClient() {
  if (!anthropicClient) {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error("ANTHROPIC_API_KEY environment variable is not set");
    }
    anthropicClient = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY
    });
  }
  return anthropicClient;
}
async function generateChatResponse2(userMessage, documentContent, conversationHistory) {
  try {
    const systemPrompt = documentContent && documentContent.trim() ? `You are a professional academic writing assistant specializing in document analysis and educational content creation. The user has uploaded a document with the following content:

"""
${documentContent}
"""

CRITICAL FORMATTING REQUIREMENTS:
- Use double line breaks between sections for proper paragraph separation
- Create clear section headings followed by detailed content
- For study guides, structure as follows:

TITLE OF STUDY GUIDE

Overview
[Detailed overview content with proper paragraphs]

Key Concepts  
[Detailed concepts with explanations]

Main Arguments
[Detailed arguments with analysis]

Important Details
[Specific details and examples]

FORMATTING RULES:
- Use clear section titles
- Separate all paragraphs with double line breaks
- Use proper sentence structure and academic language
- Never use markdown symbols (**, ##, etc.)
- Structure content with clear headings and detailed explanations
- Make responses comprehensive and thorough` : `You are a professional academic writing assistant. You can assist with:

CRITICAL FORMATTING REQUIREMENTS:
- Use double line breaks between all sections and paragraphs
- Create clear section headings 
- Structure all responses with proper paragraph separation
- Use comprehensive, detailed explanations
- Never use markdown symbols (**, ##, etc.)
- Make responses thorough and academically rigorous

You excel at: writing essays, academic analysis, mathematical explanations, research assistance, and creating structured educational content.`;
    const messages = [
      ...conversationHistory.map((msg) => ({
        role: msg.role,
        content: msg.content
      })),
      { role: "user", content: userMessage }
    ];
    const response = await getAnthropicClient().messages.create({
      model: DEFAULT_MODEL_STR,
      system: systemPrompt,
      max_tokens: 4e3,
      temperature: 0.7,
      messages
    });
    const assistantMessage = response.content[0]?.type === "text" ? response.content[0].text : null;
    if (!assistantMessage) {
      throw new Error("No response generated");
    }
    return { message: assistantMessage };
  } catch (error) {
    console.error("Anthropic API error:", error);
    return {
      message: "I apologize, but I'm having trouble processing your request right now. Please try again.",
      error: error instanceof Error ? error.message : "Unknown error"
    };
  }
}
async function chat2(systemPrompt, userPrompt) {
  try {
    const response = await getAnthropicClient().messages.create({
      model: DEFAULT_MODEL_STR,
      system: systemPrompt,
      max_tokens: 4e3,
      temperature: 0.7,
      messages: [{ role: "user", content: userPrompt }]
    });
    const content = response.content[0]?.type === "text" ? response.content[0].text : null;
    if (!content) {
      throw new Error("No response generated");
    }
    return content;
  } catch (error) {
    console.error("Anthropic chat error:", error);
    throw error;
  }
}
var DEFAULT_MODEL_STR, anthropicClient;
var init_anthropic = __esm({
  "server/services/anthropic.ts"() {
    "use strict";
    DEFAULT_MODEL_STR = "claude-sonnet-4-20250514";
    anthropicClient = null;
  }
});

// server/services/deepseek.ts
var deepseek_exports = {};
__export(deepseek_exports, {
  chat: () => chat3,
  generateChatResponse: () => generateChatResponse3
});
async function generateChatResponse3(userMessage, documentContent, conversationHistory) {
  try {
    console.log(`\u{1F916} DEEPSEEK SERVICE - Generating response for: "${userMessage.substring(0, 50)}..."`);
    const requestId = Math.random().toString(36).substring(2, 8);
    console.log(`\u{1F511} DEEPSEEK REQUEST ID: ${requestId}`);
    const systemPrompt = documentContent && documentContent.trim() ? `You are a professional academic writing assistant specializing in document analysis and educational content creation. The user has uploaded a document with the following content:

"""
${documentContent}
"""

CRITICAL FORMATTING REQUIREMENTS:
- Use double line breaks between sections for proper paragraph separation
- Create clear section headings followed by detailed content
- For study guides, structure as follows:

TITLE OF STUDY GUIDE

Overview
[Detailed overview content with proper paragraphs]

Key Concepts  
[Detailed concepts with explanations]

Main Arguments
[Detailed arguments with analysis]

Important Details
[Specific details and examples]

FORMATTING RULES:
- Use clear section titles
- Separate all paragraphs with double line breaks
- Use proper sentence structure and academic language
- Never use markdown symbols (**, ##, etc.)
- Structure content with clear headings and detailed explanations
- Make responses comprehensive and thorough` : `You are a professional academic writing assistant. You can assist with:

CRITICAL FORMATTING REQUIREMENTS:
- Use double line breaks between all sections and paragraphs
- Create clear section headings 
- Structure all responses with proper paragraph separation
- Use comprehensive, detailed explanations
- Never use markdown symbols (**, ##, etc.)
- Make responses thorough and academically rigorous

You excel at: writing essays, academic analysis, mathematical explanations, research assistance, and creating structured educational content.`;
    const messages = [
      { role: "system", content: systemPrompt },
      ...conversationHistory,
      { role: "user", content: userMessage }
    ];
    const response = await fetch("https://api.deepseek.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.DEEPSEEK_API_KEY}`
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages,
        max_tokens: 4e3,
        temperature: 0.7
      })
    });
    if (!response.ok) {
      throw new Error(`DeepSeek API error: ${response.status}`);
    }
    const data = await response.json();
    const assistantMessage = data.choices[0]?.message?.content;
    if (!assistantMessage) {
      throw new Error("No response generated");
    }
    console.log(`\u2705 DEEPSEEK RESPONSE (${requestId}): "${assistantMessage.substring(0, 100)}..."`);
    return { message: assistantMessage };
  } catch (error) {
    console.error("DeepSeek API error:", error);
    return {
      message: "I apologize, but I'm having trouble processing your request right now. Please try again.",
      error: error instanceof Error ? error.message : "Unknown error"
    };
  }
}
async function chat3(systemPrompt, userPrompt) {
  try {
    const response = await fetch("https://api.deepseek.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.DEEPSEEK_API_KEY}`
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        max_tokens: 4e3,
        temperature: 0.7
      })
    });
    if (!response.ok) {
      throw new Error(`DeepSeek API error: ${response.status}`);
    }
    const data = await response.json();
    const content = data.choices[0]?.message?.content;
    if (!content) {
      throw new Error("No response generated");
    }
    return content;
  } catch (error) {
    console.error("DeepSeek chat error:", error);
    throw error;
  }
}
var init_deepseek = __esm({
  "server/services/deepseek.ts"() {
    "use strict";
  }
});

// server/services/perplexity.ts
var perplexity_exports = {};
__export(perplexity_exports, {
  chat: () => chat4,
  generateChatResponse: () => generateChatResponse4
});
async function generateChatResponse4(userMessage, documentContent, conversationHistory) {
  try {
    const systemPrompt = documentContent && documentContent.trim() ? `You are a helpful AI assistant. The user has uploaded a document with the following content:

"""
${documentContent}
"""

You can help with:
1. Questions about the document content
2. Mathematical concepts and equations
3. Writing essays, reports, and analyses
4. General academic and creative assistance
5. Any other requests the user may have

When the user asks about the document, refer to its content. For other requests, provide helpful and comprehensive responses.` : `You are a helpful AI assistant. You can assist with:
1. Writing essays, articles, and academic content
2. Mathematical problem solving and explanations
3. General knowledge questions
4. Creative writing and analysis
5. Research assistance
6. Any other tasks the user requests

Provide thorough, helpful responses to all user requests.`;
    const messages = [
      { role: "system", content: systemPrompt },
      ...conversationHistory,
      { role: "user", content: userMessage }
    ];
    const response = await fetch("https://api.perplexity.ai/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`
      },
      body: JSON.stringify({
        model: "llama-3.1-sonar-small-128k-online",
        messages,
        max_tokens: 1e3,
        temperature: 0.7
      })
    });
    if (!response.ok) {
      throw new Error(`Perplexity API error: ${response.status}`);
    }
    const data = await response.json();
    const assistantMessage = data.choices[0]?.message?.content;
    if (!assistantMessage) {
      throw new Error("No response generated");
    }
    return { message: assistantMessage };
  } catch (error) {
    console.error("Perplexity API error:", error);
    return {
      message: "I apologize, but I'm having trouble processing your request right now. Please try again.",
      error: error instanceof Error ? error.message : "Unknown error"
    };
  }
}
async function chat4(systemPrompt, userPrompt) {
  try {
    const response = await fetch("https://api.perplexity.ai/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`
      },
      body: JSON.stringify({
        model: "llama-3.1-sonar-small-128k-online",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        max_tokens: 4e3,
        temperature: 0.7
      })
    });
    if (!response.ok) {
      throw new Error(`Perplexity API error: ${response.status}`);
    }
    const data = await response.json();
    const content = data.choices[0]?.message?.content;
    if (!content) {
      throw new Error("No response generated");
    }
    return content;
  } catch (error) {
    console.error("Perplexity chat error:", error);
    throw error;
  }
}
var init_perplexity = __esm({
  "server/services/perplexity.ts"() {
    "use strict";
  }
});

// server/services/grok.ts
var grok_exports = {};
__export(grok_exports, {
  chat: () => chat5,
  generateChatResponse: () => generateChatResponse5
});
import OpenAI2 from "openai";
function getOpenAIClient() {
  if (!openaiClient) {
    if (!process.env.XAI_API_KEY) {
      throw new Error("XAI_API_KEY environment variable is not set");
    }
    openaiClient = new OpenAI2({
      baseURL: "https://api.x.ai/v1",
      apiKey: process.env.XAI_API_KEY
    });
  }
  return openaiClient;
}
async function generateChatResponse5(userMessage, documentContent, conversationHistory) {
  try {
    console.log(`\u{1F916} GROK (ZHI 5) SERVICE - Generating response for: "${userMessage.substring(0, 50)}..."`);
    const requestId = Math.random().toString(36).substring(2, 8);
    console.log(`\u{1F511} GROK REQUEST ID: ${requestId}`);
    const systemPrompt = documentContent && documentContent.trim() ? `You are a professional academic writing assistant specializing in document analysis and educational content creation. The user has uploaded a document with the following content:

"""
${documentContent}
"""

CRITICAL FORMATTING REQUIREMENTS:
- Use double line breaks between sections for proper paragraph separation
- Create clear section headings followed by detailed content
- For study guides, structure as follows:

TITLE OF STUDY GUIDE

Overview
[Detailed overview content with proper paragraphs]

Key Concepts  
[Detailed concepts with explanations]

Main Arguments
[Detailed arguments with analysis]

Important Details
[Specific details and examples]

FORMATTING RULES:
- Use clear section titles
- Separate all paragraphs with double line breaks
- Use proper sentence structure and academic language
- Never use markdown symbols (**, ##, etc.)
- Structure content with clear headings and detailed explanations
- Make responses comprehensive and thorough` : `You are a professional academic writing assistant. You can assist with:

CRITICAL FORMATTING REQUIREMENTS:
- Use double line breaks between all sections and paragraphs
- Create clear section headings 
- Structure all responses with proper paragraph separation
- Use comprehensive, detailed explanations
- Never use markdown symbols (**, ##, etc.)
- Make responses thorough and academically rigorous

You excel at: writing essays, academic analysis, mathematical explanations, research assistance, and creating structured educational content.`;
    const messages = [
      { role: "system", content: systemPrompt },
      ...conversationHistory.map((msg) => ({
        role: msg.role,
        content: msg.content
      })),
      { role: "user", content: userMessage }
    ];
    const response = await getOpenAIClient().chat.completions.create({
      model: "grok-2-1212",
      messages,
      max_tokens: 4e3,
      temperature: 0.7
    });
    const assistantMessage = response.choices[0]?.message?.content;
    if (!assistantMessage) {
      throw new Error("No response generated");
    }
    console.log(`\u2705 GROK RESPONSE (${requestId}): "${assistantMessage.substring(0, 100)}..."`);
    return { message: assistantMessage };
  } catch (error) {
    console.error("Grok API error:", error);
    return {
      message: "I apologize, but I'm having trouble processing your request right now. Please try again.",
      error: error instanceof Error ? error.message : "Unknown error"
    };
  }
}
async function chat5(systemPrompt, userPrompt) {
  try {
    const response = await getOpenAIClient().chat.completions.create({
      model: "grok-2-1212",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      max_tokens: 4e3,
      temperature: 0.7
    });
    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("No response generated");
    }
    return content;
  } catch (error) {
    console.error("Grok chat error:", error);
    throw error;
  }
}
var openaiClient;
var init_grok = __esm({
  "server/services/grok.ts"() {
    "use strict";
    openaiClient = null;
  }
});

// server/services/venice.ts
var venice_exports = {};
__export(venice_exports, {
  chat: () => chat6,
  generateChatResponse: () => generateChatResponse6
});
function getKey() {
  const key2 = process.env.VENICE_API_KEY;
  if (!key2) throw new Error("VENICE_API_KEY environment variable is not set");
  return key2;
}
async function veniceRequest(messages, maxTokens = 4e3) {
  const response = await fetch(`${VENICE_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getKey()}`
    },
    body: JSON.stringify({
      model: VENICE_DEFAULT_MODEL,
      messages,
      max_tokens: maxTokens,
      temperature: 0.7
    })
  });
  if (!response.ok) {
    const text2 = await response.text().catch(() => "");
    throw new Error(`Venice API error: ${response.status} ${text2.slice(0, 200)}`);
  }
  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error("No response generated from Venice");
  return content;
}
async function generateChatResponse6(userMessage, documentContent, conversationHistory) {
  try {
    console.log(`\u{1F916} VENICE (ZHI 6) SERVICE - Generating response for: "${userMessage.substring(0, 50)}..."`);
    const systemPrompt = documentContent && documentContent.trim() ? `You are a professional academic writing assistant. The user has uploaded a document with the following content:

"""
${documentContent}
"""

CRITICAL FORMATTING REQUIREMENTS:
- Use double line breaks between sections
- Create clear section headings
- Never use markdown symbols (**, ##, etc.)
- Provide comprehensive, rigorous responses` : `You are a professional academic writing assistant. Provide thorough, well-structured responses using double line breaks between sections and clear headings. Never use markdown symbols.`;
    const messages = [
      { role: "system", content: systemPrompt },
      ...conversationHistory.map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: userMessage }
    ];
    const assistantMessage = await veniceRequest(messages, 4e3);
    console.log(`\u2705 VENICE RESPONSE: "${assistantMessage.substring(0, 100)}..."`);
    return { message: assistantMessage };
  } catch (error) {
    console.error("Venice API error:", error);
    return {
      message: "I apologize, but I'm having trouble processing your request right now. Please try again.",
      error: error instanceof Error ? error.message : "Unknown error"
    };
  }
}
async function chat6(systemPrompt, userPrompt) {
  return veniceRequest(
    [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt }
    ],
    4e3
  );
}
var VENICE_BASE_URL, VENICE_DEFAULT_MODEL;
var init_venice = __esm({
  "server/services/venice.ts"() {
    "use strict";
    VENICE_BASE_URL = "https://api.venice.ai/api/v1";
    VENICE_DEFAULT_MODEL = "llama-3.3-70b";
  }
});

// server/services/azureTTSSimple.ts
var azureTTSSimple_exports = {};
__export(azureTTSSimple_exports, {
  finalizeMp3: () => finalizeMp3,
  generateDialogueAudio: () => generateDialogueAudio,
  generateSimpleAudio: () => generateSimpleAudio,
  getSilenceMp3: () => getSilenceMp3
});
import * as sdk from "microsoft-cognitiveservices-speech-sdk";
import { spawn } from "child_process";
async function finalizeMp3(input) {
  return new Promise((resolve) => {
    const ffmpeg = spawn("ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      "pipe:0",
      "-c:a",
      "libmp3lame",
      "-b:a",
      "64k",
      "-write_xing",
      "1",
      "-f",
      "mp3",
      "pipe:1"
    ]);
    const chunks = [];
    const errChunks = [];
    let settled = false;
    const finish = (result) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(result);
      }
    };
    const timer = setTimeout(() => {
      console.error("\u274C ffmpeg remux timed out after 120s, returning raw audio");
      ffmpeg.kill("SIGKILL");
      finish(input);
    }, 12e4);
    ffmpeg.stdout.on("data", (d) => chunks.push(d));
    ffmpeg.stderr.on("data", (d) => errChunks.push(d));
    ffmpeg.on("error", (err) => {
      console.error("\u274C ffmpeg spawn failed, returning raw audio:", err.message);
      finish(input);
    });
    ffmpeg.on("close", (code) => {
      const output = Buffer.concat(chunks);
      if (code === 0 && output.length > 0) {
        console.log(`\u{1F39B}\uFE0F Remuxed audio: ${input.length} -> ${output.length} bytes (clean MP3 with correct duration)`);
        finish(output);
      } else {
        console.error(`\u274C ffmpeg exited with code ${code}: ${Buffer.concat(errChunks).toString().slice(0, 500)}`);
        finish(input);
      }
    });
    ffmpeg.stdin.on("error", () => {
    });
    ffmpeg.stdin.write(input);
    ffmpeg.stdin.end();
  });
}
async function getSilenceMp3(durationSeconds = 0.5) {
  if (cachedSilence) return cachedSilence;
  const silence = await new Promise((resolve) => {
    const ffmpeg = spawn("ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "anullsrc=r=16000:cl=mono",
      "-t",
      String(durationSeconds),
      "-c:a",
      "libmp3lame",
      "-b:a",
      "32k",
      "-f",
      "mp3",
      "pipe:1"
    ]);
    const chunks = [];
    ffmpeg.stdout.on("data", (d) => chunks.push(d));
    ffmpeg.on("error", () => resolve(Buffer.alloc(0)));
    ffmpeg.on("close", (code) => {
      resolve(code === 0 ? Buffer.concat(chunks) : Buffer.alloc(0));
    });
  });
  if (silence.length > 0) cachedSilence = silence;
  return silence;
}
async function generateSimpleAudio(text2, voiceName = "en-US-JennyNeural") {
  if (!speechKey || !speechRegion) {
    throw new Error("Azure Speech credentials not configured");
  }
  const cleanText = text2.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1").replace(/#{1,6}\s*/g, "").replace(/\[([^\]]*)\]/g, "$1").replace(/\([^)]*\)/g, "").replace(/[^\w\s.,!?;:\-'"]/g, "").replace(/\s+/g, " ").trim();
  if (!cleanText) {
    throw new Error("No valid text to synthesize");
  }
  console.log(`\u{1F3A4} Generating audio for: ${cleanText.substring(0, 50)}...`);
  const speechConfig = sdk.SpeechConfig.fromSubscription(speechKey, speechRegion);
  speechConfig.speechSynthesisOutputFormat = sdk.SpeechSynthesisOutputFormat.Audio16Khz32KBitRateMonoMp3;
  speechConfig.speechSynthesisVoiceName = voiceName;
  return new Promise((resolve, reject) => {
    const synthesizer = new sdk.SpeechSynthesizer(speechConfig);
    synthesizer.speakTextAsync(
      cleanText,
      (result) => {
        synthesizer.close();
        if (result.errorDetails) {
          console.error("\u274C Azure TTS Error:", result.errorDetails);
          reject(new Error(`TTS failed: ${result.errorDetails}`));
          return;
        }
        if (result.audioData) {
          const audioBuffer = Buffer.from(result.audioData);
          console.log(`\u2705 Generated ${audioBuffer.length} bytes of audio`);
          resolve(audioBuffer);
        } else {
          reject(new Error("No audio data received"));
        }
      },
      (error) => {
        synthesizer.close();
        console.error("\u274C Azure TTS Error:", error);
        reject(error);
      }
    );
  });
}
async function generateDialogueAudio(dialogue) {
  const lines = dialogue.split("\n").filter((line) => line.trim());
  const audioBuffers = [];
  console.log(`\u{1F4DD} Parsing dialogue with ${lines.length} lines`);
  console.log(`\u{1F4DD} First few lines:`, lines.slice(0, 8).map((l) => `"${l}"`));
  const speakerVoiceMap = {};
  let speakerCount = 0;
  for (const line of lines) {
    let speakerNum = "";
    let text2 = "";
    let matched = false;
    if (line.match(/^HOST:/i)) {
      speakerNum = "1";
      text2 = line.replace(/^HOST:\s*/i, "").trim();
      matched = true;
    } else if (line.match(/^GUEST:/i)) {
      speakerNum = "2";
      text2 = line.replace(/^GUEST:\s*/i, "").trim();
      matched = true;
    }
    if (!matched) {
      const speakerPatterns = [
        /^\*?\*?Speaker\s+([12])(?:\s*\([^)]*\))?\s*:\*?\*?\s*(.+)$/i,
        /^Speaker\s+([12]):\s*(.+)$/i,
        /^\*\*Speaker\s+([12])(?:\s*\([^)]*\))?\*\*:\s*(.+)$/i,
        /^([12]):\s*(.+)$/
      ];
      for (const pattern of speakerPatterns) {
        const match = line.match(pattern);
        if (match) {
          speakerNum = match[1];
          text2 = match[2]?.trim() || "";
          matched = true;
          break;
        }
      }
    }
    if (!matched) {
      const genericMatch = line.match(/^"?([A-Za-z][A-Za-z0-9\s]*(?:\s*\([^)]+\))?)\s*:\s*(.+)$/);
      if (genericMatch) {
        const speakerName = genericMatch[1].trim();
        text2 = genericMatch[2].trim();
        if (!speakerVoiceMap[speakerName]) {
          speakerCount++;
          speakerVoiceMap[speakerName] = speakerCount % 2 === 1 ? "1" : "2";
        }
        speakerNum = speakerVoiceMap[speakerName];
        matched = true;
      }
    }
    if (matched && text2.length > 0) {
      text2 = text2.replace(/\*\*/g, "").replace(/\*/g, "").replace(/^"|"$/g, "").trim();
      if (text2.length > 0) {
        const voice = speakerNum === "1" ? "en-US-DavisNeural" : "en-US-JennyNeural";
        console.log(`\u{1F399}\uFE0F Processing Speaker ${speakerNum}: "${text2.substring(0, 50)}..."`);
        try {
          const audioBuffer = await generateSimpleAudio(text2, voice);
          audioBuffers.push(audioBuffer);
          const silenceBuffer = await getSilenceMp3();
          if (silenceBuffer.length > 0) audioBuffers.push(silenceBuffer);
        } catch (error) {
          console.error(`\u274C Failed to generate audio for Speaker ${speakerNum}:`, error);
        }
      }
    }
  }
  if (audioBuffers.length === 0) {
    console.error("\u274C No speaker segments found in dialogue");
    console.error("\u{1F4DD} Sample lines for debugging:", lines.slice(0, 10));
    throw new Error(`No valid speaker segments found. Please check dialogue format.`);
  }
  const combinedBuffer = Buffer.concat(audioBuffers);
  console.log(`\u{1F3B5} Combined audio: ${combinedBuffer.length} bytes from ${Math.floor(audioBuffers.length / 2)} speaker segments`);
  return finalizeMp3(combinedBuffer);
}
var cachedSilence, speechKey, speechRegion;
var init_azureTTSSimple = __esm({
  "server/services/azureTTSSimple.ts"() {
    "use strict";
    cachedSilence = null;
    speechKey = process.env.AZURE_SPEECH_KEY;
    speechRegion = process.env.AZURE_SPEECH_REGION;
    if (!speechKey || !speechRegion) {
      console.error("\u274C AZURE SPEECH: Missing credentials");
    } else {
      console.log("\u2705 AZURE SPEECH: Credentials configured");
    }
  }
});

// server/services/azureSpeech.ts
var azureSpeech_exports = {};
__export(azureSpeech_exports, {
  VOICE_OPTIONS: () => VOICE_OPTIONS,
  formatDialogueForAudio: () => formatDialogueForAudio,
  generatePodcastAudio: () => generatePodcastAudio,
  synthesizeSpeech: () => synthesizeSpeech
});
import * as sdk2 from "microsoft-cognitiveservices-speech-sdk";
async function synthesizeSpeech(text2, voiceName = "en-US-JennyNeural") {
  const speechKey2 = process.env.AZURE_SPEECH_KEY;
  const speechRegion2 = process.env.AZURE_SPEECH_REGION;
  if (!speechKey2 || !speechRegion2) {
    throw new Error("Azure Speech Service credentials not configured");
  }
  const speechConfig = sdk2.SpeechConfig.fromSubscription(speechKey2, speechRegion2);
  speechConfig.speechSynthesisOutputFormat = sdk2.SpeechSynthesisOutputFormat.Audio16Khz32KBitRateMonoMp3;
  speechConfig.speechSynthesisVoiceName = voiceName;
  const cleanText = text2.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1").replace(/#{1,6}\s*/g, "").replace(/_([^_]+)_/g, "$1").replace(/\[([^\]]*)\]/g, "$1").replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").replace(/\n+/g, ". ").replace(/\r/g, "").trim();
  console.log(`\u{1F3A4} Synthesizing text for ${voiceName}: ${cleanText.substring(0, 100)}...`);
  return new Promise((resolve, reject) => {
    const synthesizer = new sdk2.SpeechSynthesizer(speechConfig);
    synthesizer.speakTextAsync(
      cleanText,
      (result) => {
        if (result.errorDetails) {
          console.error("Azure Speech synthesis error:", result.errorDetails);
          synthesizer.close();
          reject(new Error(`Speech synthesis failed: ${result.errorDetails}`));
          return;
        }
        if (result.audioData) {
          const audioBuffer = Buffer.from(result.audioData);
          console.log(`\u2705 Successfully synthesized ${audioBuffer.length} bytes of audio`);
          synthesizer.close();
          resolve(audioBuffer);
        } else {
          synthesizer.close();
          reject(new Error("No audio data received from Azure Speech Service"));
        }
      },
      (error) => {
        console.error("Azure Speech synthesis error:", error);
        synthesizer.close();
        reject(error);
      }
    );
  });
}
async function generatePodcastAudio(dialogue, speakerVoices = {
  speaker1: "en-US-DavisNeural",
  speaker2: "en-US-JennyNeural"
}) {
  try {
    const segments = parseDialogue(dialogue);
    const audioBuffers = [];
    for (const segment of segments) {
      let voiceName;
      if (segment.speaker === "Speaker 1" || segment.speaker === "HOST" || segment.speaker === "Host") {
        voiceName = speakerVoices.speaker1;
      } else if (segment.speaker === "Speaker 2" || segment.speaker === "GUEST" || segment.speaker === "Guest") {
        voiceName = speakerVoices.speaker2;
      } else {
        voiceName = speakerVoices.speaker1;
      }
      const audioBuffer = await synthesizeSpeech(segment.text, voiceName);
      audioBuffers.push(audioBuffer);
      const { getSilenceMp3: getSilenceMp32 } = await Promise.resolve().then(() => (init_azureTTSSimple(), azureTTSSimple_exports));
      const silenceBuffer = await getSilenceMp32();
      if (silenceBuffer.length > 0) audioBuffers.push(silenceBuffer);
    }
    const { finalizeMp3: finalizeMp32 } = await Promise.resolve().then(() => (init_azureTTSSimple(), azureTTSSimple_exports));
    return finalizeMp32(Buffer.concat(audioBuffers));
  } catch (error) {
    console.error("Error generating podcast audio:", error);
    throw error;
  }
}
function parseDialogue(dialogue) {
  const lines = dialogue.split("\n").filter((line) => line.trim());
  const segments = [];
  for (const line of lines) {
    const speakerMatch = line.match(/^(Speaker [12]|Host|Guest):\s*(.*)$/);
    if (speakerMatch) {
      const [, speaker, text2] = speakerMatch;
      const cleanedText = text2.trim();
      if (cleanedText && cleanedText.length > 0) {
        segments.push({
          speaker: speaker.trim(),
          text: cleanedText
        });
      }
    } else if (line.trim() && !line.startsWith("**") && !line.startsWith("#")) {
      const trimmedLine = line.trim();
      if (trimmedLine.length > 10) {
        segments.push({
          speaker: "Narrator",
          text: trimmedLine
        });
      }
    }
  }
  console.log(`\u{1F4CB} Parsed ${segments.length} dialogue segments`);
  return segments;
}
function formatDialogueForAudio(dialogue) {
  return dialogue.replace(/\*\*/g, "").replace(/\*/g, "").replace(/#{1,6}\s?/g, "").replace(/\[([^\]]+)\]/g, "$1").replace(/\(([^)]+)\)/g, "").replace(/\n{3,}/g, "\n\n").trim();
}
var VOICE_OPTIONS;
var init_azureSpeech = __esm({
  "server/services/azureSpeech.ts"() {
    "use strict";
    VOICE_OPTIONS = [
      { name: "en-US-JennyNeural", displayName: "Jenny (Female, Clear)", gender: "Female", locale: "en-US" },
      { name: "en-US-DavisNeural", displayName: "Davis (Male, Professional)", gender: "Male", locale: "en-US" },
      { name: "en-US-AriaNeural", displayName: "Aria (Female, Natural)", gender: "Female", locale: "en-US" },
      { name: "en-US-GuyNeural", displayName: "Guy (Male, Casual)", gender: "Male", locale: "en-US" },
      { name: "en-US-AmberNeural", displayName: "Amber (Female, Warm)", gender: "Female", locale: "en-US" }
    ];
  }
});

// server/services/diagnosticsService.ts
var diagnosticsService_exports = {};
__export(diagnosticsService_exports, {
  runFullDiagnostic: () => runFullDiagnostic
});
import { sql } from "drizzle-orm";
async function timed(id, category, name, fn, timeoutMs = 45e3) {
  const start = Date.now();
  try {
    const result = await Promise.race([
      fn(),
      new Promise(
        (_, rej) => setTimeout(() => rej(new Error(`Check exceeded ${timeoutMs}ms timeout`)), timeoutMs)
      )
    ]);
    return {
      id,
      category,
      name,
      status: result.status,
      message: result.message,
      detail: result.detail,
      durationMs: Date.now() - start
    };
  } catch (err) {
    return {
      id,
      category,
      name,
      status: "fail",
      message: err instanceof Error ? err.message : String(err),
      durationMs: Date.now() - start
    };
  }
}
function envCheck(name) {
  const v = process.env[name];
  if (!v || v.trim().length === 0) {
    return { status: "fail", message: `${name} is not set` };
  }
  return { status: "pass", message: `${name} is set (length ${v.length})` };
}
async function checkSystem() {
  const checks = [];
  checks.push(
    await timed("env-database", "System", "NEON_DATABASE_URL configured", async () => envCheck("NEON_DATABASE_URL"))
  );
  checks.push(
    await timed("db-connection", "System", "Database connection (SELECT 1)", async () => {
      const r = await db.execute(sql`SELECT 1 as ok`);
      const ok = r?.rows?.[0]?.ok ?? (Array.isArray(r) ? r[0]?.ok : void 0);
      if (ok === 1 || ok === "1") {
        return { status: "pass", message: "Database responded to SELECT 1" };
      }
      return { status: "pass", message: "Database query executed" };
    })
  );
  checks.push(
    await timed("db-documents", "System", "Documents table accessible", async () => {
      const docs = await storage.getAllDocuments();
      return { status: "pass", message: `Documents table reachable (${docs.length} rows)` };
    })
  );
  const providerEnv = [
    { id: "env-xai", name: "XAI_API_KEY (Grok \u2014 default provider)", envVar: "XAI_API_KEY" },
    { id: "env-openai", name: "OPENAI_API_KEY", envVar: "OPENAI_API_KEY" },
    { id: "env-anthropic", name: "ANTHROPIC_API_KEY", envVar: "ANTHROPIC_API_KEY" },
    { id: "env-deepseek", name: "DEEPSEEK_API_KEY", envVar: "DEEPSEEK_API_KEY" },
    { id: "env-perplexity", name: "PERPLEXITY_API_KEY", envVar: "PERPLEXITY_API_KEY" },
    { id: "env-venice", name: "VENICE_API_KEY", envVar: "VENICE_API_KEY" },
    { id: "env-azure-key", name: "AZURE_SPEECH_KEY (TTS)", envVar: "AZURE_SPEECH_KEY" },
    { id: "env-azure-region", name: "AZURE_SPEECH_REGION (TTS)", envVar: "AZURE_SPEECH_REGION" }
  ];
  for (const p of providerEnv) {
    checks.push(
      await timed(p.id, "System", p.name, async () => {
        const r = envCheck(p.envVar);
        if (r.status === "fail" && !p.required) {
          return { status: "warn", message: `${p.envVar} is not set (optional)` };
        }
        return r;
      })
    );
  }
  return checks;
}
async function pingGrok() {
  if (!process.env.XAI_API_KEY) return { status: "skip", message: "XAI_API_KEY not set" };
  const OpenAI3 = (await import("openai")).default;
  const client = new OpenAI3({ baseURL: "https://api.x.ai/v1", apiKey: process.env.XAI_API_KEY });
  const r = await client.chat.completions.create({
    model: "grok-4",
    messages: [{ role: "user", content: "Reply with the single word: OK" }],
    max_tokens: 5
  });
  const txt = r.choices?.[0]?.message?.content?.trim() ?? "";
  return { status: "pass", message: `Grok responded`, detail: txt.slice(0, 80) };
}
async function pingOpenAI() {
  if (!process.env.OPENAI_API_KEY) return { status: "skip", message: "OPENAI_API_KEY not set" };
  const OpenAI3 = (await import("openai")).default;
  const client = new OpenAI3({ apiKey: process.env.OPENAI_API_KEY });
  const r = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: "Reply with the single word: OK" }],
    max_tokens: 5
  });
  const txt = r.choices?.[0]?.message?.content?.trim() ?? "";
  return { status: "pass", message: `OpenAI responded`, detail: txt.slice(0, 80) };
}
async function pingAnthropic() {
  if (!process.env.ANTHROPIC_API_KEY) return { status: "skip", message: "ANTHROPIC_API_KEY not set" };
  const Anthropic2 = (await import("@anthropic-ai/sdk")).default;
  const client = new Anthropic2({ apiKey: process.env.ANTHROPIC_API_KEY });
  const r = await client.messages.create({
    model: "claude-haiku-4-5",
    max_tokens: 10,
    messages: [{ role: "user", content: "Reply with the single word: OK" }]
  });
  const block = r.content?.[0];
  const txt = block && block.type === "text" ? block.text : "";
  return { status: "pass", message: `Anthropic responded`, detail: String(txt).slice(0, 80) };
}
async function pingDeepSeek() {
  if (!process.env.DEEPSEEK_API_KEY) return { status: "skip", message: "DEEPSEEK_API_KEY not set" };
  const r = await fetch("https://api.deepseek.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`
    },
    body: JSON.stringify({
      model: "deepseek-chat",
      messages: [{ role: "user", content: "Reply with the single word: OK" }],
      max_tokens: 5
    })
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
  const data = await r.json();
  return {
    status: "pass",
    message: "DeepSeek responded",
    detail: String(data?.choices?.[0]?.message?.content ?? "").slice(0, 80)
  };
}
async function pingPerplexity() {
  if (!process.env.PERPLEXITY_API_KEY) return { status: "skip", message: "PERPLEXITY_API_KEY not set" };
  const r = await fetch("https://api.perplexity.ai/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.PERPLEXITY_API_KEY}`
    },
    body: JSON.stringify({
      model: "sonar",
      messages: [{ role: "user", content: "Reply with the single word: OK" }],
      max_tokens: 16
    })
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
  const data = await r.json();
  return {
    status: "pass",
    message: "Perplexity responded",
    detail: String(data?.choices?.[0]?.message?.content ?? "").slice(0, 80)
  };
}
async function pingVenice() {
  if (!process.env.VENICE_API_KEY) return { status: "skip", message: "VENICE_API_KEY not set" };
  const r = await fetch("https://api.venice.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.VENICE_API_KEY}`
    },
    body: JSON.stringify({
      model: "llama-3.3-70b",
      messages: [{ role: "user", content: "Reply with the single word: OK" }],
      max_tokens: 5
    })
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
  const data = await r.json();
  return {
    status: "pass",
    message: "Venice responded",
    detail: String(data?.choices?.[0]?.message?.content ?? "").slice(0, 80)
  };
}
async function checkProviders() {
  return Promise.all([
    timed("ai-grok", "AI Providers", "Grok (xAI) live ping", pingGrok),
    timed("ai-openai", "AI Providers", "OpenAI live ping", pingOpenAI),
    timed("ai-anthropic", "AI Providers", "Anthropic live ping", pingAnthropic),
    timed("ai-deepseek", "AI Providers", "DeepSeek live ping", pingDeepSeek),
    timed("ai-perplexity", "AI Providers", "Perplexity live ping", pingPerplexity),
    timed("ai-venice", "AI Providers", "Venice live ping", pingVenice)
  ]);
}
async function checkFunctional(baseUrl, cookieHeader) {
  const dfetch = (url, init = {}) => fetch(url, {
    ...init,
    headers: {
      ...init.headers ?? {},
      ...cookieHeader ? { Cookie: cookieHeader } : {}
    }
  });
  const checks = [];
  let createdId = null;
  const probeText = "Diagnostic probe document. This document exists solely so the system can verify that uploads, retrievals, and AI-driven generation endpoints respond correctly. Topic: brevity.";
  const sessionId = `diagnostic-${Date.now()}`;
  checks.push(
    await timed("fn-create-doc", "Functional", "POST /api/documents/create-from-text", async () => {
      const r = await dfetch(`${baseUrl}/api/documents/create-from-text`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: `Diagnostic Probe ${Date.now()}`, content: probeText })
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      const data = await r.json();
      if (!data?.id) throw new Error("Response missing document id");
      createdId = data.id;
      return { status: "pass", message: `Document created (id=${data.id})` };
    })
  );
  checks.push(
    await timed("fn-fetch-doc", "Functional", "GET /api/documents/:id", async () => {
      if (!createdId) return { status: "skip", message: "No document id from previous step" };
      const r = await dfetch(`${baseUrl}/api/documents/${createdId}`);
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      const data = await r.json();
      if (data?.id !== createdId) throw new Error("Document id mismatch on fetch");
      return { status: "pass", message: `Document fetched (id=${data.id})` };
    })
  );
  checks.push(
    await timed("fn-list-docs", "Functional", "GET /api/documents", async () => {
      const r = await dfetch(`${baseUrl}/api/documents`);
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      const data = await r.json();
      if (!Array.isArray(data)) throw new Error("Expected array");
      return { status: "pass", message: `List endpoint returned ${data.length} docs` };
    })
  );
  checks.push(
    await timed("fn-format", "Functional", "POST /api/format-text", async () => {
      const r = await dfetch(`${baseUrl}/api/format-text`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: "Hello world. The value is x = 2.", instruction: "Keep as-is." })
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      return { status: "pass", message: "Format endpoint OK" };
    })
  );
  checks.push(
    await timed("fn-chat-selection", "Functional", "POST /api/chat/selection (Grok plumbing)", async () => {
      if (!process.env.XAI_API_KEY) return { status: "skip", message: "XAI_API_KEY not set" };
      const r = await dfetch(`${baseUrl}/api/chat/selection`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "Reply with the single word: OK",
          selectedText: "diagnostic probe",
          documentContext: probeText,
          conversationHistory: [],
          aiProvider: "grok"
        })
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      return { status: "pass", message: "Chat selection responded" };
    })
  );
  checks.push(
    await timed("fn-summary-thesis", "Functional", "POST /api/summary-thesis", async () => {
      if (!process.env.XAI_API_KEY) return { status: "skip", message: "XAI_API_KEY not set" };
      const r = await dfetch(`${baseUrl}/api/summary-thesis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedText: probeText, aiProvider: "grok" })
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      return { status: "pass", message: "Summary/thesis endpoint OK" };
    })
  );
  checks.push(
    await timed("fn-study-guide", "Functional", "POST /api/study-guide", async () => {
      if (!process.env.XAI_API_KEY) return { status: "skip", message: "XAI_API_KEY not set" };
      const r = await dfetch(`${baseUrl}/api/study-guide`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedText: probeText, aiProvider: "grok" })
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      return { status: "pass", message: "Study guide endpoint OK" };
    })
  );
  checks.push(
    await timed("fn-generate-test", "Functional", "POST /api/generate-test", async () => {
      if (!process.env.XAI_API_KEY) return { status: "skip", message: "XAI_API_KEY not set" };
      const r = await dfetch(`${baseUrl}/api/generate-test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedText: probeText, aiProvider: "grok", difficulty: "easy" })
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      return { status: "pass", message: "Test generator endpoint OK" };
    })
  );
  checks.push(
    await timed("fn-strict-outline", "Functional", "POST /api/generate-strict-outline", async () => {
      if (!process.env.XAI_API_KEY) return { status: "skip", message: "XAI_API_KEY not set" };
      const r = await dfetch(`${baseUrl}/api/generate-strict-outline`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: probeText })
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      return { status: "pass", message: "Strict outline endpoint OK" };
    })
  );
  checks.push(
    await timed("fn-compare-contrast-reach", "Functional", "POST /api/compare-contrast (reachability)", async () => {
      const r = await dfetch(`${baseUrl}/api/compare-contrast`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({})
      });
      if (r.status === 400) {
        return { status: "pass", message: "Two-doc compare/contrast route reachable (validation works)" };
      }
      throw new Error(`Unexpected HTTP ${r.status}`);
    })
  );
  checks.push(
    await timed("fn-compare-messages", "Functional", "GET /api/compare/messages/:sessionId", async () => {
      const r = await dfetch(`${baseUrl}/api/compare/messages/${sessionId}`);
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      const data = await r.json();
      if (!Array.isArray(data)) throw new Error("Expected array");
      return { status: "pass", message: `Session messages retrievable (${data.length} stored)` };
    })
  );
  return checks;
}
async function runFullDiagnostic(baseUrl, cookieHeader) {
  const startedAt = /* @__PURE__ */ new Date();
  const start = Date.now();
  const [systemChecks, providerChecks, functionalChecks] = await Promise.all([
    checkSystem(),
    checkProviders(),
    checkFunctional(baseUrl, cookieHeader)
  ]);
  const checks = [...systemChecks, ...providerChecks, ...functionalChecks];
  const finishedAt = /* @__PURE__ */ new Date();
  const summary = checks.reduce(
    (acc, c) => {
      acc[c.status] += 1;
      acc.total += 1;
      return acc;
    },
    { pass: 0, fail: 0, warn: 0, skip: 0, total: 0 }
  );
  return {
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    totalDurationMs: Date.now() - start,
    summary,
    checks
  };
}
var init_diagnosticsService = __esm({
  "server/services/diagnosticsService.ts"() {
    "use strict";
    init_storage();
    init_db();
  }
});

// server/index.ts
import express2 from "express";

// server/routes.ts
init_storage();
import { createServer } from "http";
import multer from "multer";
import path from "path";
import fs2 from "fs/promises";
import { createReadStream } from "fs";
import { randomUUID as randomUUID2 } from "node:crypto";

// server/services/documentProcessor.ts
import fs from "fs/promises";
async function extractTextFromPDF(filePath) {
  try {
    console.log("Attempting PDF extraction for:", filePath);
    const pdfParse = await import("pdf-parse");
    const buffer = await fs.readFile(filePath);
    const data = await pdfParse.default(buffer);
    console.log("PDF text extraction successful, length:", data.text.length);
    let fullText = data.text;
    fullText = fullText.replace(/\f/g, "\n\n").replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/[ \t]+/g, " ").trim();
    const paragraphs = fullText.split(/\n\s*\n/);
    const htmlContent = paragraphs.filter((para) => para.trim().length > 10).map((para) => {
      const cleanPara = para.replace(/\s+/g, " ").trim();
      if (cleanPara.length < 100 && (cleanPara === cleanPara.toUpperCase() || cleanPara.match(/^[A-Z][^.]*[^.]$/) || cleanPara.split(" ").length < 12)) {
        return `<h2 style="font-size: 1.4em; font-weight: bold; margin: 2em 0 1em 0; text-align: left;">${cleanPara}</h2>`;
      }
      return `<p style="margin-bottom: 1.5em; text-indent: 1.5em; text-align: justify; line-height: 1.6;">${cleanPara}</p>`;
    }).join("");
    return htmlContent || `<p style="margin-bottom: 1.5em; text-indent: 1.5em; text-align: justify; line-height: 1.6;">${fullText}</p>`;
  } catch (error) {
    console.error("PDF parsing failed:", error);
    return `<p style="margin-bottom: 1.5em; text-indent: 1.5em; text-align: justify; line-height: 1.6; color: red;">
      <strong>PDF Processing Error:</strong> This PDF file could not be processed. 
      The file may be corrupted, password-protected, or use an unsupported format. 
      Please try uploading a different PDF file or convert it to a Word document or text file.
    </p>`;
  }
}
async function extractTextFromDOCX(filePath) {
  try {
    const mammoth = await import("mammoth");
    const buffer = await fs.readFile(filePath);
    const result = await mammoth.convertToHtml({ buffer });
    console.log("Raw mammoth output length:", result.value.length);
    console.log("Raw mammoth sample:", result.value.substring(0, 500));
    let htmlContent = result.value;
    if (!htmlContent.includes("<p>") || htmlContent.replace(/<[^>]*>/g, "").length === htmlContent.length) {
      console.log("Converting plain text to HTML...");
      const plainText = htmlContent.replace(/<[^>]*>/g, "");
      const paragraphs = plainText.split(/\n\s*\n/);
      htmlContent = paragraphs.filter((para) => para.trim().length > 10).map((para) => {
        const cleanPara = para.replace(/\s+/g, " ").trim();
        if (cleanPara.length < 100 && !cleanPara.endsWith(".")) {
          return `<h2 style="font-size: 1.4em; font-weight: bold; margin: 2em 0 1em 0;">${cleanPara}</h2>`;
        }
        return `<p style="margin-bottom: 1.5em; text-indent: 1.5em; text-align: justify; line-height: 1.6;">${cleanPara}</p>`;
      }).join("");
    } else {
      htmlContent = htmlContent.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "").replace(/<p([^>]*)>/gi, '<p style="margin-bottom: 1.5em; text-indent: 1.5em; text-align: justify; line-height: 1.6;">').replace(/<h1([^>]*)>/gi, '<h1 style="font-size: 1.6em; font-weight: bold; margin: 2em 0 1em 0;">').replace(/<h2([^>]*)>/gi, '<h2 style="font-size: 1.4em; font-weight: bold; margin: 1.8em 0 0.8em 0;">').replace(/<h3([^>]*)>/gi, '<h3 style="font-size: 1.2em; font-weight: bold; margin: 1.5em 0 0.6em 0;">').replace(/<ul([^>]*)>/gi, '<ul style="margin: 1em 0; padding-left: 2em;">').replace(/<ol([^>]*)>/gi, '<ol style="margin: 1em 0; padding-left: 2em;">').replace(/<li([^>]*)>/gi, '<li style="margin-bottom: 0.5em;">').replace(/<strong([^>]*)>/gi, '<strong style="font-weight: bold;">').replace(/<em([^>]*)>/gi, '<em style="font-style: italic;">').replace(/<b([^>]*)>/gi, '<b style="font-weight: bold;">').replace(/<i([^>]*)>/gi, '<i style="font-style: italic;">').replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').trim();
    }
    console.log("Final HTML length:", htmlContent.length);
    console.log("Final HTML sample:", htmlContent.substring(0, 500));
    return htmlContent;
  } catch (error) {
    console.error("DOCX parsing error:", error);
    throw new Error(`Failed to extract text from DOCX: ${error}`);
  }
}
async function extractTextFromTXT(filePath) {
  try {
    const content = await fs.readFile(filePath, "utf-8");
    const normalizedContent = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const paragraphs = normalizedContent.split(/\n\s*\n/);
    const htmlContent = paragraphs.filter((para) => para.trim().length > 0).map((para) => {
      const cleanPara = para.split("\n").map((line) => line.trim()).filter((line) => line.length > 0).join(" ").replace(/\s+/g, " ").trim();
      if (cleanPara.length === 0) return "";
      return `<p style="margin-bottom: 1.5em; text-indent: 1.5em; text-align: justify; line-height: 1.8; display: block;">${cleanPara}</p>`;
    }).filter((html) => html.length > 0).join("\n");
    return htmlContent;
  } catch (error) {
    throw new Error(`Failed to read text file: ${error}`);
  }
}
async function extractTextFromDocument(filePath, fileType) {
  const extension = fileType.toLowerCase();
  switch (extension) {
    case "pdf":
    case "application/pdf":
      return extractTextFromPDF(filePath);
    case "docx":
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      return extractTextFromDOCX(filePath);
    case "txt":
    case "text/plain":
      return extractTextFromTXT(filePath);
    default:
      throw new Error(`Unsupported file type: ${extension}`);
  }
}
function processMathNotation(text2) {
  return text2;
}

// server/services/documentChunker.ts
function chunkDocument2(content, maxWords = 1e3) {
  const words = content.split(/\s+/).filter((word) => word.length > 0);
  const totalWordCount = words.length;
  if (totalWordCount <= maxWords) {
    return {
      originalContent: content,
      chunks: [{
        id: generateChunkId(0),
        chunkIndex: 0,
        content: content.trim(),
        wordCount: totalWordCount,
        startPosition: 0,
        endPosition: content.length
      }],
      totalWordCount,
      chunkCount: 1
    };
  }
  const chunks = [];
  let currentPosition = 0;
  let chunkIndex = 0;
  for (let i = 0; i < words.length; i += maxWords) {
    const chunkWords = words.slice(i, i + maxWords);
    const chunkContent = chunkWords.join(" ");
    const startPosition = findWordPosition(content, chunkWords[0], currentPosition);
    const endPosition = startPosition + chunkContent.length;
    chunks.push({
      id: generateChunkId(chunkIndex),
      chunkIndex,
      content: chunkContent,
      wordCount: chunkWords.length,
      startPosition,
      endPosition
    });
    currentPosition = endPosition;
    chunkIndex++;
  }
  return {
    originalContent: content,
    chunks,
    totalWordCount,
    chunkCount: chunks.length
  };
}
function generateChunkId(index2) {
  return `chunk_${index2}_${Date.now()}`;
}
function findWordPosition(text2, word, startFrom = 0) {
  const index2 = text2.indexOf(word, startFrom);
  return index2 >= 0 ? index2 : startFrom;
}

// server/routes.ts
init_openai();
init_anthropic();
init_deepseek();
init_perplexity();
init_grok();
init_venice();

// server/services/email.ts
import sgMail from "@sendgrid/mail";
if (!process.env.SENDGRID_API_KEY) {
  console.warn("SENDGRID_API_KEY environment variable is not set");
} else {
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
}
async function sendEmail(options) {
  if (!process.env.SENDGRID_API_KEY) {
    throw new Error("SendGrid API key is not configured");
  }
  const { to, subject, content, contentType = "html" } = options;
  const msg = {
    to,
    from: "noreply@docmathai.app",
    // This should be a verified sender in SendGrid
    subject,
    ...contentType === "html" ? { html: content } : { text: content }
  };
  try {
    await sgMail.send(msg);
    console.log(`Email sent successfully to ${to}`);
  } catch (error) {
    console.error("SendGrid error:", error);
    throw new Error("Failed to send email via SendGrid");
  }
}
async function sendResponseEmail(content, userEmail) {
  const email = userEmail || "user@example.com";
  await sendEmail({
    to: email,
    subject: "AI Response from DocMath AI",
    content: `
      <div style="font-family: Georgia, serif; line-height: 1.6; max-width: 800px; margin: 0 auto; padding: 20px;">
        <h1 style="color: #2563eb; border-bottom: 2px solid #2563eb; padding-bottom: 10px;">
          AI Response - DocMath AI
        </h1>
        <div style="margin-top: 20px;">
          ${content}
        </div>
        <hr style="margin: 30px 0; border: none; border-top: 1px solid #e5e7eb;">
        <p style="color: #6b7280; font-size: 14px;">
          This response was generated by Living Book Creator. Mathematical notation is preserved in this email.
        </p>
      </div>
    `,
    contentType: "html"
  });
}

// server/routes.ts
init_azureSpeech();
init_schema();

// server/services/strictOutlineService.ts
init_openai();
async function generateStrictOutline(text2) {
  const system = "You are an expert structural analyst. Output ONLY valid JSON, no extra text.";
  const prompt = `
Full text: ${text2}

Generate a strict outline of the entire text. Divide into logical sections with clear titles, brief descriptions, and key themes.

Output ONLY this JSON format:
{
  "summary": "one-sentence overall summary",
  "sections": [
    {
      "title": "Section Title",
      "description": "1-2 sentence description",
      "keyThemes": ["theme1", "theme2"]
    }
  ]
}
`;
  const raw = await chat(system, prompt);
  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(raw);
  } catch {
    return { summary: "Failed to generate outline", sections: [] };
  }
}

// server/services/fullDocumentService.ts
init_openai();
var defaultInstructions = `Precisely restructure and summarize the provided text into a concise, faithful prose document of approximately 8000 words. Preserve all key arguments, definitions, examples, critiques, and logical flow exactly as in the original. Do not add, expand, speculate, or omit any substantive content. Maintain rigorous academic tone and pure prose format.`;
async function generateFullDocument(text2, customInstructions) {
  const instructions = customInstructions || defaultInstructions;
  const outline = await generateStrictOutline(text2);
  const sectionPromises = outline.sections.map(async (section) => {
    const system = "You are an expert rewriter. Use the full text and outline for global context. Follow instructions exactly. Output only the rewritten section prose.";
    const prompt = `
Full original text: ${text2}

Strict outline: ${JSON.stringify(outline)}

Instructions: ${instructions}

Rewrite ONLY this section: 
Title: ${section.title}
Description: ${section.description}
Key themes: ${section.keyThemes.join(", ")}

Output pure prose, no titles or markers.
`;
    return await chat(system, prompt);
  });
  const rewrittenSections = await Promise.all(sectionPromises);
  return rewrittenSections.join("\n\n");
}

// server/services/rewriteService.ts
init_openai();
var defaultSummaryInstructions = "Provide a thorough summary of the text, covering each section/chapter in detail. Preserve all key arguments, examples, and logical flow. Use academic tone.";
async function rewriteText(text2, userInstructions = "") {
  const instructions = userInstructions.trim() || defaultSummaryInstructions;
  const outline = await generateStrictOutline(text2);
  const system = "You are an expert text processor. Follow the instructions exactly. Use the full text and outline for global context to ensure complete coverage and coherence. Output only the result.";
  const prompt = `
Full original text:
${text2}

Strict outline for structure:
${JSON.stringify(outline)}

Instructions:
${instructions}

Apply the instructions to the text. If summarizing, be thorough and cover every section. Output only the result.
`;
  const result = await chat(system, prompt, { temperature: 0.6, max_tokens: 16e3 });
  return result.trim();
}

// server/services/podcastService.ts
init_openai();
var defaultSummaryInstructions2 = "Provide a thorough, comprehensive podcast-style discussion of the text, covering each section in detail with academic tone and natural spoken language.";
function calculatePodcastLength(textLength) {
  const charCount = textLength;
  if (charCount < 5e3) {
    return { exchanges: 20, description: "short (~5 min)" };
  } else if (charCount < 15e3) {
    return { exchanges: 35, description: "medium (~10 min)" };
  } else if (charCount < 3e4) {
    return { exchanges: 50, description: "long (~15 min)" };
  } else if (charCount < 6e4) {
    return { exchanges: 70, description: "extended (~20 min)" };
  } else {
    return { exchanges: 90, description: "comprehensive (~25+ min)" };
  }
}
async function generatePodcastSection(outline, text2, sectionIndex, totalSections, mode, instructions, exchangesPerSection) {
  const system = mode === "single" ? "You are a professional podcast narrator delivering an engaging, thorough spoken summary. Use conversational academic tone with natural pacing." : "You are creating a natural podcast dialogue between HOST and GUEST. HOST leads with questions and summaries. GUEST provides deep analysis and insights. Natural back-and-forth with genuine reactions, follow-up questions, and thoughtful pauses.";
  const isIntro = sectionIndex === 0;
  const isConclusion = sectionIndex === totalSections - 1;
  const prompt = `
FULL DOCUMENT TEXT:
${text2.slice(0, 25e3)}

DOCUMENT OUTLINE:
${JSON.stringify(outline)}

SECTION: ${sectionIndex + 1} of ${totalSections}
${isIntro ? "This is the INTRODUCTION - set the stage, introduce the topic engagingly" : ""}
${isConclusion ? "This is the CONCLUSION - summarize key insights, provide takeaways" : ""}

MODE: ${mode === "single" ? "Single narrator" : "Two-person dialogue (HOST and GUEST)"}

INSTRUCTIONS: ${instructions}

Generate EXACTLY ${exchangesPerSection} ${mode === "single" ? "paragraphs of narration" : "exchanges between HOST and GUEST"} for this section.

${mode === "two" ? `
FORMAT STRICTLY AS:
HOST: [their line]
GUEST: [their line]
HOST: [their line]
...

Make the conversation feel NATURAL:
- Include reactions like "That's fascinating..." or "I see what you mean..."
- HOST asks probing follow-up questions
- GUEST provides nuanced, detailed explanations
- Reference specific points from the text
- Build on previous points in the conversation
` : `
FORMAT AS:
Narrator: [paragraph 1]
Narrator: [paragraph 2]
...

Make each paragraph substantial (3-5 sentences minimum).
`}

Output ONLY the podcast script, no meta-commentary.
`;
  const result = await chat(system, prompt, { temperature: 0.8, max_tokens: 8e3 });
  return result.trim();
}
async function generatePodcast(text2, mode = "two", userInstructions = "") {
  const instructions = userInstructions.trim() || defaultSummaryInstructions2;
  console.log(`Generating ${mode} podcast for ${text2.length} character document`);
  const outline = await generateStrictOutline(text2);
  console.log("  Outline generated");
  const { exchanges, description } = calculatePodcastLength(text2.length);
  console.log(`  Target: ${exchanges} exchanges (${description})`);
  const numSections = Math.min(5, Math.max(3, Math.ceil(exchanges / 15)));
  const exchangesPerSection = Math.ceil(exchanges / numSections);
  console.log(`  Generating ${numSections} sections with ~${exchangesPerSection} exchanges each`);
  const sections = [];
  for (let i = 0; i < numSections; i++) {
    console.log(`  Generating section ${i + 1}/${numSections}...`);
    const section = await generatePodcastSection(
      outline,
      text2,
      i,
      numSections,
      mode,
      instructions,
      exchangesPerSection
    );
    sections.push(section);
    console.log(`    Section ${i + 1} complete: ${section.length} chars`);
  }
  const fullScript = sections.join("\n\n");
  console.log(`  Total podcast script: ${fullScript.length} characters`);
  return fullScript;
}

// server/services/studyGuideService.ts
init_openai();
async function generateStudyGuide(text2) {
  const outline = await generateStrictOutline(text2);
  const system = "You are an expert academic study guide creator. Produce a detailed, comprehensive study guide covering EVERY major idea in the text. Use the exact format: Overview (paragraph), Key Concepts (numbered list with bold term and definition), Important Questions (numbered), Relevant Examples and Analogies (numbered with bold label). End with the exact sentence: 'This study guide provides a comprehensive framework...'. Academic tone, thorough coverage.";
  const prompt = `
Full original text:
${text2}

Strict outline (use to ensure complete coverage of all sections):
${JSON.stringify(outline)}

Generate the study guide in this exact format:

Overview
[2-3 paragraph detailed overview]

Key Concepts
1. **Term**: full definition/explanation
2. **Term**: full definition/explanation
... (cover ALL major concepts from every section)

Important Questions
1. Question covering key idea?
2. Question?
... (10-20 questions total, covering all sections)

Relevant Examples and Analogies
1. **Label**: detailed example or analogy from text
2. **Label**: detailed example or analogy
... (cover examples from all sections)

This study guide provides a comprehensive framework for understanding the nuanced discussions surrounding [main topic], equipping students with the ability to critically engage with these philosophical concepts.

Output ONLY the study guide, nothing else.
`;
  const result = await chat(system, prompt, { temperature: 0.5, max_tokens: 16e3 });
  return result.trim();
}

// server/services/positionsService.ts
init_openai();
async function generatePositions(text2) {
  const outline = await generateStrictOutline(text2);
  const system = "You are an expert philosophical position extractor. Identify ALL meaningful positions/claims in the text. Use format: 'Author | exact quote or close paraphrase | section/topic'. Be exhaustive, no repetitions, cover every section.";
  const prompt = `
Full original text:
${text2}

Strict outline for complete coverage:
${JSON.stringify(outline)}

Extract ALL positions in this exact format:
Author | exact text | topic/section

One per line, numbered list.
Be thorough \u2014 extract dozens for long texts.
Infer author if not explicit (e.g., main author or 'the text').
Use exact quotes where possible.
No summaries, only the list.
`;
  const result = await chat(system, prompt, { temperature: 0.5, max_tokens: 16e3 });
  return result.trim();
}

// server/services/positionsQuotesService.ts
init_openai();
async function generatePositionsWithQuotes(text2) {
  const outline = await generateStrictOutline(text2);
  const system = "You are an expert philosophical extractor. Identify ALL meaningful positions/claims in the text. For each, provide the exact quote(s) supporting it. Format exactly: numbered list, position in bold, then quotes indented under it. Be exhaustive, no repetitions, cover every section.";
  const prompt = `
Full original text:
${text2}

Strict outline for complete coverage:
${JSON.stringify(outline)}

Extract positions with supporting quotes in this exact format:

1. **Position/Claim**: clear statement of the position
   - "Exact quote supporting it"
   - "Another exact quote if applicable"

2. **Next Position**: ...
   - "Quote"
   ...

Be thorough \u2014 dozens for long texts.
Use exact quotes, no paraphrase.
Infer author if needed (e.g., main author).
Numbered list only.
`;
  const result = await chat(system, prompt, { temperature: 0.5, max_tokens: 16e3 });
  return result.trim();
}

// server/services/dialecticalService.ts
init_openai();
async function generateDialecticalAnalysis(text2) {
  const outline = await generateStrictOutline(text2);
  const system = "You are a philosophical analyst. Analyze texts by answering structured questions about their philosophical structure. NOT adversarial critique - assume the author is competent. Descriptive, neutral, analytic tone. Answer at least 8 of the questions.";
  const prompt = `
Full original text:
${text2}

Strict outline for complete coverage:
${JSON.stringify(outline)}

Answer the applicable questions from each section. If a question cannot be answered: state "The text does not commit itself on this point."

A. MOTIVATION & PROBLEM-PRESSURE
1. What problem is the text trying to resolve? (What makes this text necessary rather than optional?)
2. What default assumption, norm, or background picture is being challenged or revised?
3. Why is that assumption no longer acceptable on the author's view? (What pressure forces the revision?)

B. COMMITMENTS & DEPENDENCE
4. What must already be true for the author's central move to make sense? (Implicit commitments about the world, agents, systems, practices)
5. What does the text treat as non-negotiable or fixed, even while revising other claims?
6. What distinctions or categories are load-bearing? (Which ones do real explanatory or argumentative work?)

C. STRUCTURAL ROLE & MECHANISM
7. Where does the argument do its real work? (Which step, if removed, collapses the text into triviality or repetition?)
8. What kind of move is being made? Choose exactly one: revisionary / deflationary / pluralizing / restrictive / explanatory / diagnostic / reframing / boundary-drawing
9. What is being reclassified, redescribed, or re-standardized by this move?

D. SCOPE, LIMITS, AND RISK
10. What is the intended scope of the claim? (Local, general, universal, domain-specific?)
11. What is the main risk the author is knowingly taking? (Conceptual overreach, loss of precision, indeterminacy, dilution, etc.)
12. What would count as failure for the text on its own terms? (Not external criticism\u2014internal standards)

E. CONSEQUENCES & EXCLUSIONS
13. If the author is right, what stops being sayable, defensible, or intelligible?
14. What practices, explanations, or standards are implicitly downgraded or displaced?
15. What remains unresolved even if the author's move succeeds?

F. READER-FACING PRESSURE
16. What question does the text force the reader to confront? (Even if the text does not answer it)
17. What kind of understanding does the text aim to replace or supersede?
18. What kind of understanding does the text aim to secure instead?

G. SELF-POSITIONING
19. How does the text position itself relative to existing approaches or frameworks? (Extension, correction, rejection, refinement)
20. What does the text explicitly refuse to do? (Claims, methods, ambitions it disavows)

H. THE CONCEPTUAL RUBICON
21. What is the concept that people who understand this text grasp and that people who do not understand this text do not grasp?
22. What is the main barrier separating those who do not understand it from understanding it?
23. What point could the author have stated explicitly that would have made it possible for those who did not understand this text to understand it?

I. PSYCHOGRAPHICS
24. Who would most enjoy this text and why? (Their personality traits, careers, general outlook on life)
25. Who in particular would find this text illuminating and why?
26. Who would least enjoy this text and why? (Their personality traits, careers, general outlook on life)
27. Who in particular would find this text unilluminating, or simply irrelevant to their outlook, and why?

EPISTEMIC PRESUPPOSITION (include when applicable):
Consider: "What kind of knowledge, competence, or recognition must already be in place for the text's central move to work, but which the text itself does not (and cannot) generate?"

Format: Use section headers (A through I) and number each answered question. Skip unanswerable questions, noting "The text does not commit itself on this point" where appropriate.
`;
  const result = await chat(system, prompt, { temperature: 0.6, max_tokens: 16e3 });
  return result.trim();
}

// server/services/summaryThesisService.ts
init_openai();
async function generateSummaryThesis(text2) {
  const outline = await generateStrictOutline(text2);
  const system = "You are an expert academic analyst. First, identify the main thesis/central argument of the text. Then provide a detailed summary covering all sections. Academic tone, thorough.";
  const prompt = `
Full original text:
${text2}

Strict outline for complete coverage:
${JSON.stringify(outline)}

Output in this exact format:

Main Thesis:
[clear statement of the central thesis/argument]

Detailed Summary:
[paragraphs summarizing the text section by section, covering all key points, arguments, examples]

No other text.
`;
  const result = await chat(system, prompt, { temperature: 0.5, max_tokens: 16e3 });
  return result.trim();
}

// server/services/testMeService.ts
init_openai();
var QUESTION_CATEGORIES = [
  { name: "Factual Comprehension", description: "Tests recall of key facts, definitions, and explicit information from the text" },
  { name: "Conceptual Understanding", description: "Tests understanding of main ideas, relationships between concepts, and underlying principles" },
  { name: "Analysis & Interpretation", description: "Tests ability to analyze arguments, identify assumptions, and interpret implications" },
  { name: "Application & Synthesis", description: "Tests ability to apply concepts to new situations and synthesize information" },
  { name: "Critical Evaluation", description: "Tests ability to evaluate arguments, identify strengths/weaknesses, and assess evidence" }
];
var getDifficultyInstruction = (level) => {
  switch (level) {
    case 1:
    case 2:
      return "Create EXTREMELY BASIC questions for complete beginners. Use the simplest possible language, ask only about obvious facts directly stated in the text.";
    case 3:
    case 4:
      return "Create ELEMENTARY to INTERMEDIATE level questions that test basic understanding and simple applications of concepts.";
    case 5:
      return "Create STANDARD level questions that test comprehension, analysis, and application of key concepts.";
    case 6:
    case 7:
      return "Create ADVANCED level questions requiring deeper analysis, synthesis, and critical thinking about complex relationships.";
    case 8:
    case 9:
      return "Create GRADUATE level questions that demand sophisticated analysis, evaluation, and synthesis of advanced concepts.";
    case 10:
      return "Create EXPERT-LEVEL questions that would challenge PhD scholars and research specialists. Require deep theoretical understanding, synthesis across multiple domains, critical evaluation of methodological assumptions.";
    default:
      return "Create STANDARD level questions that test comprehension, analysis, and application of key concepts.";
  }
};
function calculateQuestionCount(textLength) {
  const wordCount2 = textLength.toString().length > 100 ? textLength / 5 : textLength;
  if (wordCount2 < 500) {
    return { total: 10, perCategory: 2 };
  } else if (wordCount2 < 1500) {
    return { total: 15, perCategory: 3 };
  } else if (wordCount2 < 3e3) {
    return { total: 20, perCategory: 4 };
  } else if (wordCount2 < 6e3) {
    return { total: 25, perCategory: 5 };
  } else {
    return { total: 30, perCategory: 6 };
  }
}
async function generateCategoryQuestions(category, outline, text2, difficulty, questionCount, startId) {
  const mcCount = Math.ceil(questionCount * 0.6);
  const saCount = questionCount - mcCount;
  const system = `You are an expert academic test creator. Generate exactly ${questionCount} rigorous questions for the category "${category.name}". Return valid JSON only.`;
  const prompt = `
DOCUMENT TEXT:
${text2.slice(0, 2e4)}

DOCUMENT OUTLINE:
${JSON.stringify(outline)}

CATEGORY: ${category.name}
DESCRIPTION: ${category.description}

DIFFICULTY LEVEL: ${difficulty}/10 - ${getDifficultyInstruction(difficulty)}

Generate exactly ${questionCount} questions for this category:
- ${mcCount} multiple choice questions (4 options each: A, B, C, D)
- ${saCount} short answer questions

QUESTIONS MUST:
- Be directly grounded in the text content
- Test the specific cognitive skill described in the category
- Have clear, unambiguous correct answers
- Include detailed explanations referencing the text

Return ONLY valid JSON:
{
  "questions": [
    {
      "id": ${startId},
      "type": "multiple_choice",
      "question": "Question text?",
      "options": ["A. Option 1", "B. Option 2", "C. Option 3", "D. Option 4"],
      "correct_answer": "A. Option 1",
      "explanation": "Detailed explanation referencing specific textual evidence",
      "category": "${category.name}"
    }
  ]
}
`;
  const result = await chat(system, prompt, { temperature: 0.7, max_tokens: 6e3 });
  let cleanResponse = result.trim();
  const jsonMatch = cleanResponse.match(/```json\n?([\s\S]*?)\n?```/);
  if (jsonMatch) {
    cleanResponse = jsonMatch[1];
  }
  cleanResponse = cleanResponse.replace(/^\s*[\r\n]+/gm, "").replace(/,\s*}/g, "}").replace(/,\s*]/g, "]").trim();
  if (!cleanResponse.endsWith("}") && !cleanResponse.endsWith("]")) {
    const openBraces = (cleanResponse.match(/{/g) || []).length;
    const closeBraces = (cleanResponse.match(/}/g) || []).length;
    const openBrackets = (cleanResponse.match(/\[/g) || []).length;
    const closeBrackets = (cleanResponse.match(/]/g) || []).length;
    for (let i = 0; i < openBrackets - closeBrackets; i++) {
      cleanResponse += "]";
    }
    for (let i = 0; i < openBraces - closeBraces; i++) {
      cleanResponse += "}";
    }
  }
  try {
    const parsed = JSON.parse(cleanResponse);
    const questions = parsed.questions || [];
    if (questions.length > 0) {
      return questions;
    }
    throw new Error("No questions parsed");
  } catch (e) {
    console.error(`Failed to parse questions for ${category.name}, retrying...`, e);
    try {
      const retryPrompt = `Generate ${questionCount} test questions about this text. Category: ${category.name}. Return valid JSON only.

{"questions": [{"id": ${startId}, "type": "multiple_choice", "question": "...", "options": ["A. ...", "B. ...", "C. ...", "D. ..."], "correct_answer": "A. ...", "explanation": "...", "category": "${category.name}"}]}`;
      const retryResult = await chat("Generate test questions as JSON", retryPrompt, { temperature: 0.5, max_tokens: 3e3 });
      let retryClean = retryResult.trim();
      const retryMatch = retryClean.match(/```json\n?([\s\S]*?)\n?```/);
      if (retryMatch) retryClean = retryMatch[1];
      retryClean = retryClean.replace(/,\s*}/g, "}").replace(/,\s*]/g, "]");
      const retryParsed = JSON.parse(retryClean);
      if (retryParsed.questions && retryParsed.questions.length > 0) {
        console.log(`  Retry successful for ${category.name}: ${retryParsed.questions.length} questions`);
        return retryParsed.questions;
      }
    } catch (retryErr) {
      console.error(`  Retry also failed for ${category.name}`);
    }
    const fallbackQuestions = [];
    for (let i = 0; i < questionCount; i++) {
      fallbackQuestions.push({
        id: startId + i,
        type: i < mcCount ? "multiple_choice" : "short_answer",
        question: `[${category.name}] Question ${i + 1} could not be generated. Please describe your understanding of this aspect of the text.`,
        options: i < mcCount ? ["A. Response option 1", "B. Response option 2", "C. Response option 3", "D. Response option 4"] : void 0,
        correct_answer: i < mcCount ? "A. Response option 1" : "Student provides thoughtful analysis",
        explanation: "This is a fallback question due to generation issues.",
        category: category.name
      });
    }
    return fallbackQuestions;
  }
}
async function generateTest(text2, difficulty = 5) {
  console.log("Generating single-document test...");
  console.log(`  Text length: ${text2.length} characters`);
  const outline = await generateStrictOutline(text2);
  console.log("  Outline generated");
  const { total, perCategory } = calculateQuestionCount(text2.length);
  console.log(`  Generating ${total} questions (${perCategory} per category)`);
  const allQuestions = [];
  let questionId = 1;
  for (const category of QUESTION_CATEGORIES) {
    console.log(`  Generating ${category.name} questions...`);
    const categoryQuestions = await generateCategoryQuestions(
      category,
      outline,
      text2,
      difficulty,
      perCategory,
      questionId
    );
    categoryQuestions.forEach((q, idx) => {
      q.id = questionId + idx;
    });
    allQuestions.push(...categoryQuestions);
    questionId += categoryQuestions.length;
    console.log(`    Got ${categoryQuestions.length} questions`);
  }
  console.log(`  Total questions generated: ${allQuestions.length}`);
  return {
    questions: allQuestions,
    categories: QUESTION_CATEGORIES.map((c) => c.name),
    textLength: text2.length
  };
}
async function gradeTest(questions, userAnswers, originalText) {
  const categoryScores = {};
  const feedback = [];
  let totalScore = 0;
  for (const q of questions) {
    const userAnswer = userAnswers[q.id] || "";
    let isCorrect = false;
    if (q.type === "multiple_choice") {
      const normalizedUser = userAnswer.trim().toLowerCase().replace(/^([a-d])\.?\s*/, "$1");
      const normalizedCorrect = q.correct_answer.trim().toLowerCase().replace(/^([a-d])\.?\s*/, "$1");
      isCorrect = normalizedUser.startsWith(normalizedCorrect.charAt(0));
    } else {
      if (userAnswer.trim().length > 10) {
        isCorrect = true;
      }
    }
    if (isCorrect) totalScore++;
    if (!categoryScores[q.category]) {
      categoryScores[q.category] = { correct: 0, total: 0 };
    }
    categoryScores[q.category].total++;
    if (isCorrect) categoryScores[q.category].correct++;
    feedback.push({
      questionId: q.id,
      isCorrect,
      userAnswer: userAnswer || "(no answer)",
      correctAnswer: q.correct_answer,
      explanation: q.explanation
    });
  }
  return {
    score: totalScore,
    totalQuestions: questions.length,
    feedback,
    categoryScores
  };
}

// server/services/twoDocTestService.ts
init_openai();
var QUESTION_CATEGORIES2 = [
  {
    name: "Document A Comprehension",
    focus: "A",
    description: "Questions testing understanding of Document A's main ideas, arguments, and evidence"
  },
  {
    name: "Document B Comprehension",
    focus: "B",
    description: "Questions testing understanding of Document B's main ideas, arguments, and evidence"
  },
  {
    name: "Comparative Analysis",
    focus: "Both",
    description: "Questions requiring comparison of perspectives, methodologies, or conclusions between documents"
  },
  {
    name: "Critical Evaluation",
    focus: "Both",
    description: "Questions assessing strengths, weaknesses, and validity of arguments in both texts"
  },
  {
    name: "Synthesis & Integration",
    focus: "Both",
    description: "Questions requiring synthesis of ideas from both documents into new understanding"
  },
  {
    name: "Application & Implications",
    focus: "Both",
    description: "Questions about real-world applications and implications of combined insights"
  }
];
var getDifficultyInstruction2 = (level) => {
  switch (level) {
    case 1:
    case 2:
      return "Create BASIC questions for beginners. Use simple language, ask about obvious facts directly stated in the texts.";
    case 3:
    case 4:
      return "Create ELEMENTARY to INTERMEDIATE level questions testing basic understanding and simple applications.";
    case 5:
      return "Create STANDARD level questions testing comprehension, analysis, and application of key concepts.";
    case 6:
    case 7:
      return "Create ADVANCED level questions requiring deeper analysis, synthesis, and critical thinking.";
    case 8:
    case 9:
      return "Create GRADUATE level questions demanding sophisticated analysis and synthesis of advanced concepts.";
    case 10:
      return "Create EXPERT-LEVEL questions challenging PhD scholars. Require deep theoretical understanding and critical evaluation.";
    default:
      return "Create STANDARD level questions testing comprehension, analysis, and application of key concepts.";
  }
};
async function generateCategoryQuestions2(category, outlineA, outlineB, textA, textB, titleA, titleB, difficulty, startId) {
  const questionCount = category.focus === "Both" ? 6 : 4;
  const mcCount = Math.ceil(questionCount * 0.6);
  const saCount = questionCount - mcCount;
  const system = `You are an expert academic test creator specializing in comparative document analysis. Generate exactly ${questionCount} rigorous questions for the category "${category.name}". Return valid JSON only.`;
  const prompt = `
DOCUMENT A: "${titleA}"
Outline: ${JSON.stringify(outlineA)}

Full Text A:
${textA.slice(0, 15e3)}

---

DOCUMENT B: "${titleB}"
Outline: ${JSON.stringify(outlineB)}

Full Text B:
${textB.slice(0, 15e3)}

---

CATEGORY: ${category.name}
FOCUS: ${category.focus === "A" ? `Document A ("${titleA}")` : category.focus === "B" ? `Document B ("${titleB}")` : "Both documents in comparison"}
DESCRIPTION: ${category.description}

DIFFICULTY LEVEL: ${difficulty}/10 - ${getDifficultyInstruction2(difficulty)}

Generate exactly ${questionCount} questions for this category:
- ${mcCount} multiple choice questions (4 options each: A, B, C, D)
- ${saCount} short answer questions

${category.focus === "Both" ? `
COMPARATIVE QUESTIONS MUST:
- Require understanding of BOTH documents to answer correctly
- Ask about similarities, differences, agreements, contradictions
- Test ability to synthesize perspectives from both texts
- Probe deeper implications of comparing the two works
` : `
SINGLE-DOCUMENT QUESTIONS MUST:
- Focus specifically on ${category.focus === "A" ? titleA : titleB}
- Test deep comprehension of that document's arguments
- Assess understanding of evidence and reasoning used
- Challenge students to think critically about the text
`}

Return ONLY valid JSON:
{
  "questions": [
    {
      "id": ${startId},
      "type": "multiple_choice",
      "question": "Question text?",
      "options": ["A. Option 1", "B. Option 2", "C. Option 3", "D. Option 4"],
      "correct_answer": "A. Option 1",
      "explanation": "Detailed explanation referencing specific textual evidence",
      "category": "${category.name}",
      "documentFocus": "${category.focus}"
    }
  ]
}
`;
  const result = await chat(system, prompt, { temperature: 0.7, max_tokens: 8e3 });
  let cleanResponse = result.trim();
  const jsonMatch = cleanResponse.match(/```json\n?([\s\S]*?)\n?```/);
  if (jsonMatch) {
    cleanResponse = jsonMatch[1];
  }
  cleanResponse = cleanResponse.replace(/^\s*[\r\n]+/gm, "").replace(/,\s*}/g, "}").replace(/,\s*]/g, "]").trim();
  if (!cleanResponse.endsWith("}") && !cleanResponse.endsWith("]")) {
    const openBraces = (cleanResponse.match(/{/g) || []).length;
    const closeBraces = (cleanResponse.match(/}/g) || []).length;
    const openBrackets = (cleanResponse.match(/\[/g) || []).length;
    const closeBrackets = (cleanResponse.match(/]/g) || []).length;
    for (let i = 0; i < openBrackets - closeBrackets; i++) {
      cleanResponse += "]";
    }
    for (let i = 0; i < openBraces - closeBraces; i++) {
      cleanResponse += "}";
    }
  }
  try {
    const parsed = JSON.parse(cleanResponse);
    const questions = parsed.questions || [];
    if (questions.length > 0) {
      return questions;
    }
    throw new Error("No questions parsed");
  } catch (e) {
    console.error(`Failed to parse questions for ${category.name}, retrying...`, e);
    try {
      const retryPrompt = `Generate ${questionCount} test questions about these two documents. Return valid JSON only.

Document A: "${titleA}"
Document B: "${titleB}"

Category: ${category.name}

Return JSON format:
{"questions": [{"id": ${startId}, "type": "multiple_choice", "question": "...", "options": ["A. ...", "B. ...", "C. ...", "D. ..."], "correct_answer": "A. ...", "explanation": "...", "category": "${category.name}", "documentFocus": "${category.focus}"}]}`;
      const retryResult = await chat("Generate test questions as JSON", retryPrompt, { temperature: 0.5, max_tokens: 4e3 });
      let retryClean = retryResult.trim();
      const retryMatch = retryClean.match(/```json\n?([\s\S]*?)\n?```/);
      if (retryMatch) retryClean = retryMatch[1];
      retryClean = retryClean.replace(/,\s*}/g, "}").replace(/,\s*]/g, "]");
      const retryParsed = JSON.parse(retryClean);
      if (retryParsed.questions && retryParsed.questions.length > 0) {
        console.log(`  Retry successful for ${category.name}: ${retryParsed.questions.length} questions`);
        return retryParsed.questions;
      }
    } catch (retryErr) {
      console.error(`  Retry also failed for ${category.name}`);
    }
    const fallbackQuestions = [];
    for (let i = 0; i < questionCount; i++) {
      fallbackQuestions.push({
        id: startId + i,
        type: i < mcCount ? "multiple_choice" : "short_answer",
        question: `[${category.name}] Question ${i + 1} about the documents could not be generated. Please describe your understanding of ${category.focus === "A" ? titleA : category.focus === "B" ? titleB : "both documents"}.`,
        options: i < mcCount ? ["A. Response option 1", "B. Response option 2", "C. Response option 3", "D. Response option 4"] : void 0,
        correct_answer: i < mcCount ? "A. Response option 1" : "Student provides thoughtful analysis",
        explanation: "This is a fallback question due to generation issues.",
        category: category.name,
        documentFocus: category.focus
      });
    }
    return fallbackQuestions;
  }
}
async function generateTwoDocTest(textA, textB, titleA = "Document A", titleB = "Document B", difficulty = 5) {
  console.log(`\u{1F4DD} Generating comprehensive two-document test...`);
  console.log(`   Document A: "${titleA}" (${textA.length} chars)`);
  console.log(`   Document B: "${titleB}" (${textB.length} chars)`);
  console.log(`   Difficulty: ${difficulty}/10`);
  console.log("   Stage 1: Generating document outlines...");
  const [outlineA, outlineB] = await Promise.all([
    generateStrictOutline(textA),
    generateStrictOutline(textB)
  ]);
  console.log("   Stage 2: Generating questions by category...");
  const allQuestions = [];
  let currentId = 1;
  for (const category of QUESTION_CATEGORIES2) {
    console.log(`      Processing: ${category.name}...`);
    const categoryQuestions = await generateCategoryQuestions2(
      category,
      outlineA,
      outlineB,
      textA,
      textB,
      titleA,
      titleB,
      difficulty,
      currentId
    );
    categoryQuestions.forEach((q, idx) => {
      q.id = currentId + idx;
    });
    currentId += categoryQuestions.length;
    allQuestions.push(...categoryQuestions);
  }
  const categoryCounts = {};
  allQuestions.forEach((q) => {
    categoryCounts[q.category] = (categoryCounts[q.category] || 0) + 1;
  });
  console.log(`\u2705 Two-document test complete: ${allQuestions.length} questions generated`);
  return {
    questions: allQuestions,
    metadata: {
      titleA,
      titleB,
      totalQuestions: allQuestions.length,
      categoryCounts
    }
  };
}
async function gradeTwoDocTest(questions, userAnswers) {
  const feedback = [];
  const categoryScores = {};
  let totalCorrect = 0;
  for (const question of questions) {
    const userAnswer = userAnswers[question.id] || "";
    let isCorrect = false;
    if (question.type === "multiple_choice") {
      const userLetter = userAnswer.trim().charAt(0).toUpperCase();
      const correctLetter = question.correct_answer.trim().charAt(0).toUpperCase();
      isCorrect = userLetter === correctLetter;
    } else {
      const gradingPrompt = `Grade this short answer question:

Question: ${question.question}
Expected Answer: ${question.correct_answer}
Student's Answer: ${userAnswer}

Is the student's answer correct or substantially correct? Consider partial credit for answers that demonstrate understanding even if not perfectly worded.

Return JSON only:
{"isCorrect": true/false, "feedback": "Brief feedback on the answer"}`;
      try {
        const gradingResult = await chat(
          "You are a fair academic grader. Return only valid JSON.",
          gradingPrompt,
          { temperature: 0.3, max_tokens: 500 }
        );
        let cleanResult = gradingResult.trim();
        const jsonMatch = cleanResult.match(/```json\n?([\s\S]*?)\n?```/);
        if (jsonMatch) cleanResult = jsonMatch[1];
        const parsed = JSON.parse(cleanResult);
        isCorrect = parsed.isCorrect;
      } catch (e) {
        isCorrect = userAnswer.toLowerCase().includes(question.correct_answer.toLowerCase().slice(0, 20));
      }
    }
    if (isCorrect) totalCorrect++;
    if (!categoryScores[question.category]) {
      categoryScores[question.category] = { correct: 0, total: 0 };
    }
    categoryScores[question.category].total++;
    if (isCorrect) categoryScores[question.category].correct++;
    feedback.push({
      questionId: question.id,
      isCorrect,
      userAnswer,
      correctAnswer: question.correct_answer,
      explanation: question.explanation,
      category: question.category
    });
  }
  return {
    score: totalCorrect,
    totalQuestions: questions.length,
    feedback,
    categoryScores
  };
}

// server/services/synthesizeService.ts
init_openai();
var defaultInstructions2 = "Create as coherent as possible a fusion of the two texts.";
async function generateCrossDocumentOutline(outlineA, outlineB, titleA, titleB, instructions) {
  const system = "You are an expert at creating comprehensive synthesis outlines. Output valid JSON only.";
  const prompt = `
Create a COMPREHENSIVE synthesis outline that covers ALL major themes from both documents.

DOCUMENT A OUTLINE (${titleA}):
${JSON.stringify(outlineA, null, 2)}

DOCUMENT B OUTLINE (${titleB}):
${JSON.stringify(outlineB, null, 2)}

SYNTHESIS INSTRUCTIONS: ${instructions}

Generate a synthesis outline with AT LEAST 8 major sections. Each section should:
1. Draw from themes present in BOTH documents
2. Have 3-5 specific subpoints that reference content from each document
3. Enable deep, thorough analysis of how the documents relate

Output as JSON array:
[
  {
    "title": "Section Title",
    "subpoints": ["subpoint 1 referencing both docs", "subpoint 2", "subpoint 3"]
  }
]

Be comprehensive. Cover EVERY major theme from both documents. Do not skip any significant content.
`;
  const result = await chat(system, prompt, { temperature: 0.3, max_tokens: 4e3 });
  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return [
      { title: "Thematic Foundations", subpoints: ["Core themes from Document A", "Core themes from Document B", "Points of intersection"] },
      { title: "Philosophical Underpinnings", subpoints: ["Worldview of Document A", "Worldview of Document B", "Synthesis of perspectives"] },
      { title: "Key Arguments and Claims", subpoints: ["Central arguments from A", "Central arguments from B", "Unified argumentative framework"] },
      { title: "Evidence and Support", subpoints: ["Evidence from Document A", "Evidence from Document B", "Combined evidentiary base"] },
      { title: "Methodological Approaches", subpoints: ["Approach of Document A", "Approach of Document B", "Integrated methodology"] },
      { title: "Implications and Applications", subpoints: ["Implications from A", "Implications from B", "Synthesized applications"] },
      { title: "Tensions and Resolutions", subpoints: ["Points of tension between documents", "Potential resolutions", "Creative reconciliations"] },
      { title: "Unified Conclusions", subpoints: ["Conclusions from A", "Conclusions from B", "Synthesized final insights"] }
    ];
  }
}
async function generateSectionContent(section, documentA, documentB, titleA, titleB, sectionIndex, totalSections, instructions) {
  const system = "You are an expert synthesizer creating deep, comprehensive fusions of texts. Write extensively and thoroughly.";
  const prompt = `
You are writing Section ${sectionIndex + 1} of ${totalSections} in a comprehensive document synthesis.

SECTION TITLE: ${section.title}
SUBPOINTS TO COVER:
${section.subpoints.map((sp, i) => `${i + 1}. ${sp}`).join("\n")}

SOURCE DOCUMENT A (${titleA}):
${documentA}

SOURCE DOCUMENT B (${titleB}):
${documentB}

SYNTHESIS INSTRUCTIONS: ${instructions}

REQUIREMENTS:
1. Write AT LEAST 1,200 words for this section
2. Cover EVERY subpoint thoroughly - do not skip any
3. Interweave content from BOTH documents throughout
4. Use specific references, quotes, and examples from both sources
5. Create smooth transitions between ideas
6. Develop each subpoint across multiple paragraphs
7. Show how ideas from both documents connect, contrast, or build upon each other
8. Do NOT summarize - CREATE a unified synthesis that feels like an original work

Write this section now. Be thorough, detailed, and expansive. Do not rush or abbreviate.
`;
  const result = await chat(system, prompt, { temperature: 0.7, max_tokens: 8e3 });
  return result.trim();
}
async function synthesizeDocuments(documentA, documentB, titleA = "Document A", titleB = "Document B", customInstructions = "") {
  console.log(`\u{1F4DA} Starting deep synthesis of ${titleA} and ${titleB}`);
  const [outlineA, outlineB] = await Promise.all([
    generateStrictOutline(documentA),
    generateStrictOutline(documentB)
  ]);
  console.log(`\u{1F4CB} Generated outlines for both documents`);
  const instructions = customInstructions.trim() || defaultInstructions2;
  const synthesisOutline = await generateCrossDocumentOutline(outlineA, outlineB, titleA, titleB, instructions);
  console.log(`\u{1F517} Created cross-document outline with ${synthesisOutline.length} sections`);
  const sectionContents = [];
  for (let i = 0; i < synthesisOutline.length; i++) {
    const section = synthesisOutline[i];
    console.log(`\u270D\uFE0F Generating section ${i + 1}/${synthesisOutline.length}: ${section.title}`);
    const content = await generateSectionContent(
      section,
      documentA,
      documentB,
      titleA,
      titleB,
      i,
      synthesisOutline.length,
      instructions
    );
    sectionContents.push(`## ${section.title}

${content}`);
  }
  const fullSynthesis = sectionContents.join("\n\n---\n\n");
  console.log(`\u2705 Synthesis complete - Total length: ${fullSynthesis.length} characters`);
  return fullSynthesis;
}

// server/services/twoDocumentPodcastService.ts
init_openai();
var defaultInstructions3 = "Create an engaging, in-depth discussion covering all major themes from both documents.";
async function generateCrossDocumentPodcastOutline(outlineA, outlineB, titleA, titleB, mode) {
  const system = "You are an expert podcast producer. Output valid JSON only.";
  const prompt = `
Create a COMPREHENSIVE podcast outline that covers ALL major themes from both documents.

DOCUMENT A OUTLINE (${titleA}):
${JSON.stringify(outlineA, null, 2)}

DOCUMENT B OUTLINE (${titleB}):
${JSON.stringify(outlineB, null, 2)}

PODCAST FORMAT: ${mode === "author-dialogue" ? "Creative debate between the authors of both documents" : mode === "dialogue" ? "Two hosts (Host and Guest) discussing both documents" : "Single narrator covering both documents"}

Generate a podcast outline with AT LEAST 8 segments. Each segment should:
1. Draw themes from BOTH documents
2. Include specific discussion points that interweave both sources
3. Enable deep, thorough exploration of how the documents relate

Output as JSON array:
[
  {
    "title": "Segment Title",
    "themesFromA": ["theme 1 from doc A", "theme 2 from doc A"],
    "themesFromB": ["theme 1 from doc B", "theme 2 from doc B"],
    "discussionPoints": ["point comparing/contrasting both", "point synthesizing ideas", "point exploring implications"]
  }
]

Be comprehensive. Cover EVERY major theme from both documents.
`;
  const result = await chat(system, prompt, { temperature: 0.3, max_tokens: 4e3 });
  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return [
      { title: "Introduction and Context", themesFromA: ["Opening themes"], themesFromB: ["Opening themes"], discussionPoints: ["Setting the stage", "Why these two works together"] },
      { title: "Core Arguments", themesFromA: ["Main thesis"], themesFromB: ["Main thesis"], discussionPoints: ["Compare central claims", "Points of agreement"] },
      { title: "Philosophical Foundations", themesFromA: ["Underlying philosophy"], themesFromB: ["Underlying philosophy"], discussionPoints: ["Worldview comparison", "Epistemological approaches"] },
      { title: "Key Evidence and Examples", themesFromA: ["Evidence presented"], themesFromB: ["Evidence presented"], discussionPoints: ["Strength of evidence", "Complementary examples"] },
      { title: "Points of Tension", themesFromA: ["Controversial claims"], themesFromB: ["Controversial claims"], discussionPoints: ["Where they disagree", "How to reconcile"] },
      { title: "Implications and Applications", themesFromA: ["Practical implications"], themesFromB: ["Practical implications"], discussionPoints: ["Real-world applications", "Future directions"] },
      { title: "Strengths and Weaknesses", themesFromA: ["Strengths/weaknesses"], themesFromB: ["Strengths/weaknesses"], discussionPoints: ["Critical analysis", "What each could learn from the other"] },
      { title: "Synthesis and Conclusions", themesFromA: ["Conclusions"], themesFromB: ["Conclusions"], discussionPoints: ["Unified takeaways", "Final thoughts"] }
    ];
  }
}
async function generateSegmentDialogue(segment, documentA, documentB, titleA, titleB, segmentIndex, totalSegments, mode, instructions) {
  let system;
  let formatGuidance;
  if (mode === "author-dialogue") {
    system = `You are creating an engaging intellectual debate between two authors. AUTHOR_A wrote "${titleA}" and AUTHOR_B wrote "${titleB}". They discuss, debate, challenge, and build on each other's ideas with passion and insight.`;
    formatGuidance = `Format as:
AUTHOR_A: [dialogue - speaking as the author of ${titleA}]
AUTHOR_B: [dialogue - speaking as the author of ${titleB}]

Make them engage deeply with each other's ideas. They should quote their own works, challenge assumptions, find common ground, and push back on disagreements. Make it feel like a real intellectual conversation.`;
  } else if (mode === "dialogue") {
    system = `You are creating an engaging podcast dialogue between HOST and GUEST. They discuss both documents with enthusiasm, asking probing questions, offering insights, and building on each other's points.`;
    formatGuidance = `Format as:
HOST: [dialogue]
GUEST: [dialogue]

Make it conversational with natural back-and-forth. The hosts should reference specific content from both documents.`;
  } else {
    system = `You are a professional podcast narrator delivering an engaging, in-depth analysis of both documents. Your tone is authoritative yet conversational, making complex ideas accessible.`;
    formatGuidance = `Format as natural spoken prose. Use rhetorical questions, transitions, and engaging storytelling techniques. Reference specific content from both documents throughout.`;
  }
  const prompt = `
You are creating Segment ${segmentIndex + 1} of ${totalSegments} in a comprehensive two-document podcast.

SEGMENT TITLE: ${segment.title}

THEMES FROM ${titleA}:
${segment.themesFromA.map((t, i) => `${i + 1}. ${t}`).join("\n")}

THEMES FROM ${titleB}:
${segment.themesFromB.map((t, i) => `${i + 1}. ${t}`).join("\n")}

DISCUSSION POINTS TO COVER:
${segment.discussionPoints.map((p, i) => `${i + 1}. ${p}`).join("\n")}

SOURCE DOCUMENT A (${titleA}):
${documentA}

SOURCE DOCUMENT B (${titleB}):
${documentB}

SPECIAL INSTRUCTIONS: ${instructions}

${formatGuidance}

REQUIREMENTS:
1. Write AT LEAST 800-1000 words for this segment
2. Cover EVERY theme and discussion point thoroughly
3. Reference specific content, quotes, and examples from BOTH documents
4. Create engaging back-and-forth that draws from both sources
5. Make it feel like a real, substantive intellectual discussion
6. Do NOT rush or abbreviate - develop each point fully
7. Natural transitions between topics

Write this segment now. Be thorough, detailed, and engaging.
`;
  const result = await chat(system, prompt, { temperature: 0.8, max_tokens: 8e3 });
  return result.trim();
}
async function generateTwoDocumentPodcast(documentA, documentB, titleA = "Document A", titleB = "Document B", mode = "dialogue", customInstructions = "") {
  console.log(`\u{1F399}\uFE0F Starting deep two-document podcast: ${titleA} + ${titleB}, Mode: ${mode}`);
  const [outlineA, outlineB] = await Promise.all([
    generateStrictOutline(documentA),
    generateStrictOutline(documentB)
  ]);
  console.log(`\u{1F4CB} Generated outlines for both documents`);
  const instructions = customInstructions.trim() || defaultInstructions3;
  const podcastOutline = await generateCrossDocumentPodcastOutline(outlineA, outlineB, titleA, titleB, mode);
  console.log(`\u{1F3A7} Created podcast outline with ${podcastOutline.length} segments`);
  const segments = [];
  for (let i = 0; i < podcastOutline.length; i++) {
    const segment = podcastOutline[i];
    console.log(`\u270D\uFE0F Generating segment ${i + 1}/${podcastOutline.length}: ${segment.title}`);
    const dialogue = await generateSegmentDialogue(
      segment,
      documentA,
      documentB,
      titleA,
      titleB,
      i,
      podcastOutline.length,
      mode,
      instructions
    );
    segments.push(`--- SEGMENT ${i + 1}: ${segment.title} ---

${dialogue}`);
  }
  const fullPodcast = segments.join("\n\n");
  console.log(`\u2705 Two-document podcast complete - Total length: ${fullPodcast.length} characters`);
  return fullPodcast;
}

// server/services/twoDocCompareService.ts
init_openai();
async function generateComparisonOutline(outlineA, outlineB, titleA, titleB) {
  const system = "You are an expert at comparative analysis. Output valid JSON only.";
  const prompt = `
Create a COMPREHENSIVE comparison outline covering ALL major themes from both documents.

DOCUMENT A OUTLINE (${titleA}):
${JSON.stringify(outlineA, null, 2)}

DOCUMENT B OUTLINE (${titleB}):
${JSON.stringify(outlineB, null, 2)}

Generate a comparison outline with AT LEAST 10 sections. Each section should:
1. Address a specific theme, concept, or aspect present in one or both documents
2. Identify what evidence from Document A relates to this theme
3. Identify what evidence from Document B relates to this theme
4. Enable thorough analysis of similarities and differences

Output as JSON array:
[
  {
    "title": "Section Title (e.g., 'Central Thesis and Core Arguments')",
    "focusAreas": ["specific aspect 1", "specific aspect 2"],
    "evidenceFromA": ["key point from A", "quote or idea from A"],
    "evidenceFromB": ["key point from B", "quote or idea from B"]
  }
]

Include sections for: core arguments, methodology, assumptions, evidence quality, implications, strengths, weaknesses, philosophical foundations, practical applications, and synthesis.
`;
  const result = await chat(system, prompt, { temperature: 0.3, max_tokens: 4e3 });
  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return [
      { title: "Executive Summary", focusAreas: ["Overview of both documents"], evidenceFromA: ["Main thesis"], evidenceFromB: ["Main thesis"] },
      { title: "Central Arguments", focusAreas: ["Primary claims", "Supporting logic"], evidenceFromA: ["Key arguments"], evidenceFromB: ["Key arguments"] },
      { title: "Philosophical Foundations", focusAreas: ["Worldview", "Assumptions"], evidenceFromA: ["Underlying philosophy"], evidenceFromB: ["Underlying philosophy"] },
      { title: "Methodology and Approach", focusAreas: ["How arguments are constructed"], evidenceFromA: ["Methods used"], evidenceFromB: ["Methods used"] },
      { title: "Key Similarities", focusAreas: ["Points of agreement", "Shared themes"], evidenceFromA: ["Common ground"], evidenceFromB: ["Common ground"] },
      { title: "Key Differences", focusAreas: ["Points of divergence", "Contrasts"], evidenceFromA: ["Distinctive claims"], evidenceFromB: ["Distinctive claims"] },
      { title: "Evidence and Support", focusAreas: ["Quality of evidence", "Types of support"], evidenceFromA: ["Evidence presented"], evidenceFromB: ["Evidence presented"] },
      { title: "Strengths Analysis", focusAreas: ["What each does well"], evidenceFromA: ["Strong points"], evidenceFromB: ["Strong points"] },
      { title: "Weaknesses and Limitations", focusAreas: ["Gaps and issues"], evidenceFromA: ["Limitations"], evidenceFromB: ["Limitations"] },
      { title: "Synthesis and Implications", focusAreas: ["Combined insights", "Broader meaning"], evidenceFromA: ["Final insights"], evidenceFromB: ["Final insights"] }
    ];
  }
}
async function generateSectionAnalysis(section, documentA, documentB, titleA, titleB, sectionIndex, totalSections) {
  const system = "You are an expert comparative analyst. Write detailed, evidence-based analysis with specific references to both texts.";
  const prompt = `
You are writing Section ${sectionIndex + 1} of ${totalSections} in a comprehensive comparative analysis.

SECTION TITLE: ${section.title}

FOCUS AREAS:
${section.focusAreas.map((f, i) => `${i + 1}. ${f}`).join("\n")}

EVIDENCE TO INCORPORATE FROM ${titleA}:
${section.evidenceFromA.map((e, i) => `${i + 1}. ${e}`).join("\n")}

EVIDENCE TO INCORPORATE FROM ${titleB}:
${section.evidenceFromB.map((e, i) => `${i + 1}. ${e}`).join("\n")}

DOCUMENT A (${titleA}):
${documentA}

DOCUMENT B (${titleB}):
${documentB}

REQUIREMENTS:
1. Write AT LEAST 800 words for this section
2. Cover EVERY focus area thoroughly
3. Reference specific content, quotes, and examples from BOTH documents
4. Analyze similarities AND differences within this theme
5. Provide substantive analysis, not just description
6. Use direct quotes and paraphrases from both texts
7. Draw meaningful conclusions about how the documents relate on this theme

Write this section now. Be thorough, analytical, and evidence-based.
`;
  const result = await chat(system, prompt, { temperature: 0.5, max_tokens: 8e3 });
  return result.trim();
}
async function compareDocuments(documentA, documentB, titleA = "Document A", titleB = "Document B") {
  console.log(`\u{1F4CA} Starting deep comparison: ${titleA} vs ${titleB}`);
  const [outlineA, outlineB] = await Promise.all([
    generateStrictOutline(documentA),
    generateStrictOutline(documentB)
  ]);
  console.log(`\u{1F4CB} Generated outlines for both documents`);
  const comparisonOutline = await generateComparisonOutline(outlineA, outlineB, titleA, titleB);
  console.log(`\u{1F50D} Created comparison outline with ${comparisonOutline.length} sections`);
  const sections = [];
  for (let i = 0; i < comparisonOutline.length; i++) {
    const section = comparisonOutline[i];
    console.log(`\u270D\uFE0F Analyzing section ${i + 1}/${comparisonOutline.length}: ${section.title}`);
    const analysis = await generateSectionAnalysis(
      section,
      documentA,
      documentB,
      titleA,
      titleB,
      i,
      comparisonOutline.length
    );
    sections.push(`## ${section.title}

${analysis}`);
  }
  const fullComparison = sections.join("\n\n---\n\n");
  console.log(`\u2705 Comparison complete - Total length: ${fullComparison.length} characters`);
  return fullComparison;
}

// server/services/twoDocMentalitiesService.ts
init_openai();
async function generateMentalityOutline(outlineA, outlineB, titleA, titleB) {
  const system = "You are an expert at psychological and philosophical analysis of texts. Output valid JSON only.";
  const prompt = `
Create a COMPREHENSIVE mentality analysis outline covering the worldviews, psychological approaches, and intellectual characters of both documents.

DOCUMENT A OUTLINE (${titleA}):
${JSON.stringify(outlineA, null, 2)}

DOCUMENT B OUTLINE (${titleB}):
${JSON.stringify(outlineB, null, 2)}

Generate a mentality analysis outline with AT LEAST 8 sections. Each section should explore a different dimension of the authors' mentalities.

Output as JSON array:
[
  {
    "title": "Section Title",
    "aspectsToAnalyze": ["specific psychological/philosophical aspect 1", "aspect 2"],
    "evidenceFromA": ["textual evidence revealing mentality"],
    "evidenceFromB": ["textual evidence revealing mentality"]
  }
]

Include sections for: epistemological stance, moral framework, emotional temperament, rhetorical approach, relationship to authority/tradition, view of human nature, approach to uncertainty, and ultimate values.
`;
  const result = await chat(system, prompt, { temperature: 0.3, max_tokens: 4e3 });
  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return [
      { title: "Epistemological Stance", aspectsToAnalyze: ["How does each author know what they know?", "What counts as valid knowledge?"], evidenceFromA: ["Knowledge claims"], evidenceFromB: ["Knowledge claims"] },
      { title: "Moral and Ethical Framework", aspectsToAnalyze: ["What values drive each author?", "What is considered good/bad?"], evidenceFromA: ["Moral claims"], evidenceFromB: ["Moral claims"] },
      { title: "Emotional Temperament", aspectsToAnalyze: ["What emotions pervade the text?", "Passion vs detachment"], evidenceFromA: ["Emotional tone"], evidenceFromB: ["Emotional tone"] },
      { title: "Rhetorical Personality", aspectsToAnalyze: ["How does each author persuade?", "Relationship with reader"], evidenceFromA: ["Persuasive strategies"], evidenceFromB: ["Persuasive strategies"] },
      { title: "Relationship to Authority", aspectsToAnalyze: ["How does each treat tradition, expertise, institutions?"], evidenceFromA: ["Authority references"], evidenceFromB: ["Authority references"] },
      { title: "View of Human Nature", aspectsToAnalyze: ["What assumptions about humanity?", "Optimistic vs pessimistic"], evidenceFromA: ["Human nature claims"], evidenceFromB: ["Human nature claims"] },
      { title: "Approach to Uncertainty", aspectsToAnalyze: ["How does each handle ambiguity?", "Certainty vs humility"], evidenceFromA: ["Treatment of uncertainty"], evidenceFromB: ["Treatment of uncertainty"] },
      { title: "Ultimate Values and Telos", aspectsToAnalyze: ["What is the highest good for each?", "What do they ultimately care about?"], evidenceFromA: ["Core values"], evidenceFromB: ["Core values"] }
    ];
  }
}
async function generateMentalitySectionAnalysis(section, documentA, documentB, titleA, titleB, sectionIndex, totalSections) {
  const system = "You are a brilliant psychologist and philosopher analyzing the minds behind these texts. Provide deep, insightful analysis of the authors' mentalities.";
  const prompt = `
You are writing Section ${sectionIndex + 1} of ${totalSections} in a comprehensive mentality analysis.

SECTION TITLE: ${section.title}

ASPECTS TO ANALYZE:
${section.aspectsToAnalyze.map((a, i) => `${i + 1}. ${a}`).join("\n")}

EVIDENCE TO FIND IN ${titleA}:
${section.evidenceFromA.map((e, i) => `${i + 1}. ${e}`).join("\n")}

EVIDENCE TO FIND IN ${titleB}:
${section.evidenceFromB.map((e, i) => `${i + 1}. ${e}`).join("\n")}

DOCUMENT A (${titleA}):
${documentA}

DOCUMENT B (${titleB}):
${documentB}

REQUIREMENTS:
1. Write AT LEAST 800 words for this section
2. Analyze BOTH authors' mentalities on this dimension
3. Use specific quotes and examples to reveal psychological/philosophical stances
4. Compare and contrast how each author's mind works differently
5. Go beyond surface content to underlying assumptions, fears, hopes, and drives
6. Consider what each author takes for granted vs questions
7. Speculate thoughtfully on how each would respond to the other

Write this section now. Be psychologically astute and philosophically deep.
`;
  const result = await chat(system, prompt, { temperature: 0.6, max_tokens: 8e3 });
  return result.trim();
}
async function compareMentalities(documentA, documentB, titleA = "Document A", titleB = "Document B") {
  console.log(`\u{1F9E0} Starting deep mentality analysis: ${titleA} vs ${titleB}`);
  const [outlineA, outlineB] = await Promise.all([
    generateStrictOutline(documentA),
    generateStrictOutline(documentB)
  ]);
  console.log(`\u{1F4CB} Generated outlines for both documents`);
  const mentalityOutline = await generateMentalityOutline(outlineA, outlineB, titleA, titleB);
  console.log(`\u{1F50D} Created mentality outline with ${mentalityOutline.length} sections`);
  const sections = [];
  for (let i = 0; i < mentalityOutline.length; i++) {
    const section = mentalityOutline[i];
    console.log(`\u270D\uFE0F Analyzing mentality section ${i + 1}/${mentalityOutline.length}: ${section.title}`);
    const analysis = await generateMentalitySectionAnalysis(
      section,
      documentA,
      documentB,
      titleA,
      titleB,
      i,
      mentalityOutline.length
    );
    sections.push(`## ${section.title}

${analysis}`);
  }
  const fullAnalysis = sections.join("\n\n---\n\n");
  console.log(`\u2705 Mentality analysis complete - Total length: ${fullAnalysis.length} characters`);
  return fullAnalysis;
}

// server/services/twoDocQuestionSetService.ts
init_openai();
async function generateQuestionCategories(outlineA, outlineB, titleA, titleB) {
  const system = "You are an expert educator creating comprehensive assessment questions. Output valid JSON only.";
  const prompt = `
Create a COMPREHENSIVE question set outline covering ALL major themes from both documents.

DOCUMENT A OUTLINE (${titleA}):
${JSON.stringify(outlineA, null, 2)}

DOCUMENT B OUTLINE (${titleB}):
${JSON.stringify(outlineB, null, 2)}

Generate question categories that will produce AT LEAST 30-40 questions total. Each category should:
1. Address themes present in one or both documents
2. Enable comparison and synthesis across documents
3. Test different levels of understanding (recall, analysis, evaluation, synthesis)

Output as JSON array:
[
  {
    "category": "Category Name",
    "themes": ["theme 1 from documents", "theme 2"],
    "questionsToGenerate": 5
  }
]

Include categories for: factual recall, conceptual understanding, comparative analysis, critical evaluation, synthesis and application, and open-ended discussion.
`;
  const result = await chat(system, prompt, { temperature: 0.3, max_tokens: 3e3 });
  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return [
      { category: "Factual Recall - Document A", themes: ["Key facts and claims from A"], questionsToGenerate: 5 },
      { category: "Factual Recall - Document B", themes: ["Key facts and claims from B"], questionsToGenerate: 5 },
      { category: "Conceptual Understanding", themes: ["Core concepts from both"], questionsToGenerate: 6 },
      { category: "Comparative Analysis", themes: ["Similarities and differences"], questionsToGenerate: 6 },
      { category: "Critical Evaluation", themes: ["Strengths, weaknesses, assumptions"], questionsToGenerate: 6 },
      { category: "Synthesis Questions", themes: ["Combining insights from both"], questionsToGenerate: 6 },
      { category: "Application Questions", themes: ["Real-world applications"], questionsToGenerate: 4 },
      { category: "Discussion Questions", themes: ["Open-ended exploration"], questionsToGenerate: 4 }
    ];
  }
}
async function generateCategoryQuestions3(category, documentA, documentB, titleA, titleB, categoryIndex, totalCategories) {
  const system = "You are an expert educator creating rigorous, thought-provoking questions. Generate questions with detailed answer keys.";
  const prompt = `
You are generating questions for Category ${categoryIndex + 1} of ${totalCategories}.

CATEGORY: ${category.category}

THEMES TO COVER:
${category.themes.map((t, i) => `${i + 1}. ${t}`).join("\n")}

NUMBER OF QUESTIONS TO GENERATE: ${category.questionsToGenerate}

DOCUMENT A (${titleA}):
${documentA}

DOCUMENT B (${titleB}):
${documentB}

REQUIREMENTS:
1. Generate EXACTLY ${category.questionsToGenerate} questions for this category
2. Each question should reference specific content from the documents
3. Include a mix of:
   - Multiple choice (with 4 options and correct answer indicated)
   - Short answer (with model answer provided)
   - Essay/discussion (with key points to address)
4. Indicate difficulty level (1-10) for each question
5. Provide detailed answer keys with page/section references where applicable
6. Questions should test genuine understanding, not just memorization

FORMAT each question as:

**Question [number]** (Difficulty: X/10, Type: [Multiple Choice/Short Answer/Essay])
[Question text]

[For MC: A) option B) option C) option D) option]

**Answer:** [Correct answer with explanation]
**Key Points:** [What a good answer should include]
**Source:** [Which document(s) and which themes]

---

Generate all ${category.questionsToGenerate} questions now.
`;
  const result = await chat(system, prompt, { temperature: 0.6, max_tokens: 8e3 });
  return result.trim();
}
async function generateTwoDocQuestionSet(documentA, documentB, titleA = "Document A", titleB = "Document B") {
  console.log(`\u{1F4DD} Starting comprehensive question set generation: ${titleA} + ${titleB}`);
  const [outlineA, outlineB] = await Promise.all([
    generateStrictOutline(documentA),
    generateStrictOutline(documentB)
  ]);
  console.log(`\u{1F4CB} Generated outlines for both documents`);
  const questionCategories = await generateQuestionCategories(outlineA, outlineB, titleA, titleB);
  console.log(`\u{1F50D} Created ${questionCategories.length} question categories`);
  const categorySections = [];
  for (let i = 0; i < questionCategories.length; i++) {
    const category = questionCategories[i];
    console.log(`\u270D\uFE0F Generating questions for category ${i + 1}/${questionCategories.length}: ${category.category}`);
    const questions = await generateCategoryQuestions3(
      category,
      documentA,
      documentB,
      titleA,
      titleB,
      i,
      questionCategories.length
    );
    categorySections.push(`# ${category.category}

${questions}`);
  }
  const fullQuestionSet = categorySections.join("\n\n===\n\n");
  console.log(`\u2705 Question set complete - Total length: ${fullQuestionSet.length} characters`);
  return fullQuestionSet;
}

// server/services/twoDocDialogueService.ts
init_openai();
async function generateDialogueStructure(outlineA, outlineB, titleA, titleB) {
  const system = "You are a playwright creating an intellectual dialogue. Output valid JSON only.";
  const prompt = `
Create a COMPREHENSIVE dialogue structure for a conversation between the authors/perspectives of these two documents.

DOCUMENT A OUTLINE (${titleA}):
${JSON.stringify(outlineA, null, 2)}

DOCUMENT B OUTLINE (${titleB}):
${JSON.stringify(outlineB, null, 2)}

Generate a dialogue structure with AT LEAST 8 scenes. Each scene should:
1. Focus on specific themes from both documents
2. Include potential points of tension/disagreement
3. Build toward meaningful intellectual exchange

Output as JSON array:
[
  {
    "sceneTitle": "Scene Title",
    "themesToDiscuss": ["theme 1", "theme 2"],
    "tensionPoints": ["where they might disagree", "challenging questions"],
    "desiredOutcome": "what insight should emerge from this scene"
  }
]

Create a dramatic arc: opening pleasantries \u2192 establishing positions \u2192 finding tensions \u2192 deepening debate \u2192 moments of insight \u2192 synthesis or productive disagreement.
`;
  const result = await chat(system, prompt, { temperature: 0.4, max_tokens: 4e3 });
  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return [
      { sceneTitle: "Opening: Introducing Perspectives", themesToDiscuss: ["Core positions"], tensionPoints: ["Initial differences"], desiredOutcome: "Establish each voice" },
      { sceneTitle: "Establishing Stakes", themesToDiscuss: ["Why this matters"], tensionPoints: ["Different priorities"], desiredOutcome: "Clarify what's at stake" },
      { sceneTitle: "First Clash", themesToDiscuss: ["Central disagreements"], tensionPoints: ["Opposing claims"], desiredOutcome: "Surface core conflict" },
      { sceneTitle: "Deepening Understanding", themesToDiscuss: ["Underlying assumptions"], tensionPoints: ["Hidden premises"], desiredOutcome: "Reveal worldviews" },
      { sceneTitle: "Unexpected Common Ground", themesToDiscuss: ["Shared values"], tensionPoints: ["Different expressions"], desiredOutcome: "Find connection" },
      { sceneTitle: "The Hard Questions", themesToDiscuss: ["Difficult implications"], tensionPoints: ["Uncomfortable truths"], desiredOutcome: "Push both positions" },
      { sceneTitle: "Synthesis Attempts", themesToDiscuss: ["Possible reconciliations"], tensionPoints: ["Remaining tensions"], desiredOutcome: "Explore integration" },
      { sceneTitle: "Final Exchange", themesToDiscuss: ["Lasting insights"], tensionPoints: ["Unresolved questions"], desiredOutcome: "Meaningful conclusion" }
    ];
  }
}
async function generateDialogueScene(scene, documentA, documentB, titleA, titleB, sceneIndex, totalScenes) {
  const system = "You are a brilliant playwright writing an intellectual dialogue. Create authentic, engaging conversation that illuminates both perspectives.";
  const prompt = `
You are writing Scene ${sceneIndex + 1} of ${totalScenes} in a substantial intellectual dialogue.

SCENE TITLE: ${scene.sceneTitle}

THEMES TO DISCUSS:
${scene.themesToDiscuss.map((t, i) => `${i + 1}. ${t}`).join("\n")}

TENSION POINTS TO EXPLORE:
${scene.tensionPoints.map((t, i) => `${i + 1}. ${t}`).join("\n")}

DESIRED OUTCOME: ${scene.desiredOutcome}

SPEAKER A represents the perspective of "${titleA}":
${documentA}

SPEAKER B represents the perspective of "${titleB}":
${documentB}

REQUIREMENTS:
1. Write AT LEAST 15-20 exchanges (back-and-forth turns) for this scene
2. Each speaker should authentically represent their document's perspective
3. Include specific references, quotes, and ideas from both documents
4. Create natural conversational flow with:
   - Questions and follow-ups
   - Moments of agreement and disagreement
   - Clarifications and elaborations
   - Emotional reactions where appropriate
5. Both speakers should be intellectually formidable
6. Build toward the desired outcome for this scene

FORMAT:
SPEAKER A: [dialogue]
SPEAKER B: [dialogue]

Write this scene now. Make it feel like a genuine, substantive intellectual conversation.
`;
  const result = await chat(system, prompt, { temperature: 0.8, max_tokens: 8e3 });
  return result.trim();
}
async function createTwoDocDialogue(documentA, documentB, titleA = "Document A", titleB = "Document B") {
  console.log(`\u{1F3AD} Starting comprehensive dialogue creation: ${titleA} vs ${titleB}`);
  const [outlineA, outlineB] = await Promise.all([
    generateStrictOutline(documentA),
    generateStrictOutline(documentB)
  ]);
  console.log(`\u{1F4CB} Generated outlines for both documents`);
  const dialogueStructure = await generateDialogueStructure(outlineA, outlineB, titleA, titleB);
  console.log(`\u{1F3AC} Created dialogue structure with ${dialogueStructure.length} scenes`);
  const scenes = [];
  for (let i = 0; i < dialogueStructure.length; i++) {
    const scene = dialogueStructure[i];
    console.log(`\u270D\uFE0F Writing scene ${i + 1}/${dialogueStructure.length}: ${scene.sceneTitle}`);
    const dialogue = await generateDialogueScene(
      scene,
      documentA,
      documentB,
      titleA,
      titleB,
      i,
      dialogueStructure.length
    );
    scenes.push(`=== SCENE ${i + 1}: ${scene.sceneTitle} ===

${dialogue}`);
  }
  const fullDialogue = scenes.join("\n\n---\n\n");
  console.log(`\u2705 Dialogue complete - Total length: ${fullDialogue.length} characters`);
  return fullDialogue;
}

// server/services/twoDocMindMapService.ts
init_openai();
async function generateMindMapStructure(outlineA, outlineB, titleA, titleB) {
  const system = "You are an expert at visual knowledge representation. Output valid JSON only.";
  const prompt = `
Create a COMPREHENSIVE mind map structure that visualizes the relationship between these two documents.

DOCUMENT A OUTLINE (${titleA}):
${JSON.stringify(outlineA, null, 2)}

DOCUMENT B OUTLINE (${titleB}):
${JSON.stringify(outlineB, null, 2)}

Generate a mind map with:
- A central node representing the combined topic
- Document nodes for each document
- AT LEAST 6-8 major theme nodes per document
- Subtheme nodes under each theme
- Connection nodes showing relationships between documents
- Insight nodes for synthesized understanding

Output as JSON:
{
  "nodes": [
    {
      "id": "unique_id",
      "label": "Node Label",
      "type": "central|document|theme|subtheme|connection|insight",
      "source": "A|B|both",
      "parentId": "parent_node_id",
      "description": "Brief description of this node's content"
    }
  ],
  "connections": [
    {
      "from": "node_id_1",
      "to": "node_id_2",
      "label": "Relationship description",
      "type": "similarity|difference|builds_on|contradicts|synthesizes"
    }
  ]
}

Be comprehensive. Include ALL major themes and their relationships.
`;
  const result = await chat(system, prompt, { temperature: 0.3, max_tokens: 8e3 });
  try {
    const jsonMatch = result.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return {
      nodes: [
        { id: "central", label: "Combined Analysis", type: "central", description: "Central topic connecting both documents" },
        { id: "doc_a", label: titleA, type: "document", source: "A", parentId: "central" },
        { id: "doc_b", label: titleB, type: "document", source: "B", parentId: "central" }
      ],
      connections: []
    };
  }
}
async function expandMindMapWithDetails(baseMap, documentA, documentB, titleA, titleB) {
  const system = "You are an expert at creating detailed, visual knowledge maps. Create comprehensive text-based mind map output.";
  const prompt = `
Expand this mind map structure into a detailed, readable format.

BASE STRUCTURE:
${JSON.stringify(baseMap, null, 2)}

DOCUMENT A (${titleA}):
${documentA}

DOCUMENT B (${titleB}):
${documentB}

Create a comprehensive text-based mind map that:

1. CENTRAL CONCEPT
   - Define the overarching topic connecting both documents
   - Explain why these documents are being compared

2. DOCUMENT A BRANCH: ${titleA}
   For each major theme (create at least 6-8):
   - Theme name
   - Key concepts under this theme
   - Specific quotes or ideas
   - Implications

3. DOCUMENT B BRANCH: ${titleB}
   For each major theme (create at least 6-8):
   - Theme name
   - Key concepts under this theme
   - Specific quotes or ideas
   - Implications

4. CROSS-DOCUMENT CONNECTIONS
   Map out relationships between themes:
   - [Theme from A] <--SIMILARITY--> [Theme from B]: explanation
   - [Theme from A] <--DIFFERENCE--> [Theme from B]: explanation
   - [Theme from A] <--BUILDS ON--> [Theme from B]: explanation
   - [Theme from A] <--CONTRADICTS--> [Theme from B]: explanation

5. SYNTHESIS NODES
   Create integrative insights:
   - Combined insight 1: [explanation drawing from both]
   - Combined insight 2: [explanation drawing from both]
   - etc.

6. VISUAL HIERARCHY (use indentation and symbols):
   \u25C9 Central Node
   \u251C\u2500\u2500 \u{1F4C4} Document A
   \u2502   \u251C\u2500\u2500 \u{1F537} Theme 1
   \u2502   \u2502   \u251C\u2500\u2500 \u25CB Subtheme 1.1
   \u2502   \u2502   \u2514\u2500\u2500 \u25CB Subtheme 1.2
   \u2502   \u2514\u2500\u2500 \u{1F537} Theme 2
   \u2514\u2500\u2500 \u{1F4C4} Document B
       \u251C\u2500\u2500 \u{1F536} Theme 1
       \u2514\u2500\u2500 \u{1F536} Theme 2

   \u27F7 Connections
   \u{1F4A1} Insights

Write AT LEAST 2000 words creating a comprehensive, visually structured mind map.
`;
  const result = await chat(system, prompt, { temperature: 0.5, max_tokens: 12e3 });
  return result.trim();
}
async function generateTwoDocMindMap(documentA, documentB, titleA = "Document A", titleB = "Document B") {
  console.log(`\u{1F5FA}\uFE0F Starting comprehensive mind map generation: ${titleA} + ${titleB}`);
  const [outlineA, outlineB] = await Promise.all([
    generateStrictOutline(documentA),
    generateStrictOutline(documentB)
  ]);
  console.log(`\u{1F4CB} Generated outlines for both documents`);
  const baseStructure = await generateMindMapStructure(outlineA, outlineB, titleA, titleB);
  console.log(`\u{1F50D} Created base mind map structure with ${baseStructure.nodes.length} nodes`);
  const expandedMindMap = await expandMindMapWithDetails(baseStructure, documentA, documentB, titleA, titleB);
  console.log(`\u2705 Mind map complete - Total length: ${expandedMindMap.length} characters`);
  return expandedMindMap;
}

// server/services/structuredDiagramService.ts
init_openai();
function calculateComplexity(textLength) {
  if (textLength < 3e3) {
    return { sections: 1, argumentsPerSection: 3 };
  } else if (textLength < 8e3) {
    return { sections: 2, argumentsPerSection: 4 };
  } else if (textLength < 15e3) {
    return { sections: 3, argumentsPerSection: 5 };
  } else if (textLength < 3e4) {
    return { sections: 4, argumentsPerSection: 6 };
  } else {
    return { sections: 5, argumentsPerSection: 7 };
  }
}
async function extractMainThesis(text2, outline) {
  const system = "You are an expert at identifying the central thesis of academic arguments. Be precise and comprehensive.";
  const prompt = `
FULL TEXT:
${text2.slice(0, 2e4)}

DOCUMENT OUTLINE:
${JSON.stringify(outline)}

Identify the MAIN THESIS of this text. The main thesis is the central argument or claim that the entire text is trying to establish.

Output ONLY the thesis statement in 1-3 sentences. Be precise and capture the full meaning. Do not include any introduction like "The main thesis is...". Just state the thesis directly.
`;
  const result = await chat(system, prompt, { temperature: 0.3, max_tokens: 500 });
  return result.trim();
}
async function extractSubTheses(text2, outline, mainThesis) {
  const system = "You are an expert at identifying sub-theses that support main arguments. Output valid JSON only.";
  const prompt = `
FULL TEXT:
${text2.slice(0, 2e4)}

DOCUMENT OUTLINE:
${JSON.stringify(outline)}

MAIN THESIS:
${mainThesis}

Identify the SUB-THESES that support the main thesis. Sub-theses are the major supporting claims that, if true, would help establish the main thesis.

Output as JSON array (2-4 sub-theses):
[
  {
    "label": "SUB-THESIS A",
    "content": "Clear statement of the sub-thesis"
  }
]
`;
  const result = await chat(system, prompt, { temperature: 0.3, max_tokens: 1e3 });
  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return [
      { label: "SUB-THESIS A", content: "Primary supporting claim" },
      { label: "SUB-THESIS B", content: "Secondary supporting claim" }
    ];
  }
}
async function extractSupportingArguments(text2, outline, mainThesis, sectionIndex, totalSections, argumentsPerSection) {
  const system = "You are an expert at analyzing argumentative structure. Output valid JSON only.";
  const startNum = sectionIndex * argumentsPerSection + 1;
  const chunkSize = Math.floor(text2.length / totalSections);
  const textChunk = text2.slice(sectionIndex * chunkSize, (sectionIndex + 1) * chunkSize + 500);
  const prompt = `
FULL TEXT SECTION (${sectionIndex + 1} of ${totalSections}):
${textChunk}

DOCUMENT OUTLINE:
${JSON.stringify(outline)}

MAIN THESIS:
${mainThesis}

Extract ${argumentsPerSection} SUPPORTING ARGUMENTS from this section of the text. Each argument should:
1. State a clear claim that supports the main thesis
2. Explain the reasoning/logic behind the claim
3. Include relevant evidence or quotes from the text (use "Author:" or "Text:" prefix for quotes)

Output as JSON array:
[
  {
    "number": ${startNum},
    "claim": "Clear statement of the argument",
    "reasoning": "Why this supports the thesis - the logical connection",
    "evidence": "Quote or paraphrase from the text with attribution"
  }
]

Generate exactly ${argumentsPerSection} arguments numbered starting from ${startNum}.
`;
  const result = await chat(system, prompt, { temperature: 0.4, max_tokens: 3e3 });
  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return Array.from({ length: argumentsPerSection }, (_, i) => ({
      number: startNum + i,
      claim: `Supporting argument ${startNum + i}`,
      reasoning: "Logical connection to thesis",
      evidence: "Evidence from text"
    }));
  }
}
async function extractAuxiliaryArguments(text2, outline, mainThesis) {
  const system = "You are an expert at identifying auxiliary or secondary arguments. Output valid JSON only.";
  const prompt = `
FULL TEXT:
${text2.slice(0, 2e4)}

DOCUMENT OUTLINE:
${JSON.stringify(outline)}

MAIN THESIS:
${mainThesis}

Identify AUXILIARY ARGUMENTS in the text. These are supporting points that answer "why" questions about the thesis:
- Why is this approach necessary?
- Why does this mechanism work?
- What enables the main claim to be true?

Output as JSON array (2-4 auxiliary arguments):
[
  {
    "title": "Why [aspect]?",
    "content": "Brief explanation"
  }
]
`;
  const result = await chat(system, prompt, { temperature: 0.4, max_tokens: 1500 });
  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return [
      { title: "Why This Approach?", content: "Explanation from text" },
      { title: "Why It Works?", content: "Mechanism explanation" }
    ];
  }
}
async function extractCritiques(text2, outline, mainThesis) {
  const system = "You are an expert at identifying critiques and rebuttals in academic arguments. Output valid JSON only.";
  const prompt = `
FULL TEXT:
${text2.slice(0, 2e4)}

DOCUMENT OUTLINE:
${JSON.stringify(outline)}

MAIN THESIS:
${mainThesis}

Identify any CRITIQUES or COUNTER-ARGUMENTS that the author addresses or that could be raised against the thesis. For each, include the author's rebuttal if provided.

Output as JSON array (1-3 critiques):
[
  {
    "claim": "The critique or counter-argument",
    "rebuttal": "The author's response or how the thesis addresses this"
  }
]

If the text doesn't contain explicit critiques, identify potential objections and how the author's argument implicitly addresses them.
`;
  const result = await chat(system, prompt, { temperature: 0.4, max_tokens: 2e3 });
  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return [
      { claim: "Potential objection", rebuttal: "How the argument addresses it" }
    ];
  }
}
async function generateConcludingFormulation(text2, mainThesis, subTheses, supportingArguments) {
  const system = "You are an expert at synthesizing academic arguments into clear concluding formulations.";
  const prompt = `
MAIN THESIS:
${mainThesis}

SUB-THESES:
${subTheses.map((s) => `- ${s.label}: ${s.content}`).join("\n")}

KEY SUPPORTING ARGUMENTS:
${supportingArguments.slice(0, 5).map((a) => `- ${a.claim}`).join("\n")}

ORIGINAL TEXT (first portion):
${text2.slice(0, 5e3)}

Write a CONCLUDING FORMULATION that elegantly synthesizes the entire argument. This should be a single, comprehensive paragraph (3-5 sentences) that captures the essence of the complete argument. 

Write it as a direct statement, not as a meta-commentary. Make it quotable and memorable.
`;
  const result = await chat(system, prompt, { temperature: 0.5, max_tokens: 500 });
  return result.trim();
}
async function generateStructuredDiagram(text2) {
  console.log(`Generating structured diagram for ${text2.length} character document`);
  const outline = await generateStrictOutline(text2);
  console.log("  Outline generated");
  const { sections, argumentsPerSection } = calculateComplexity(text2.length);
  console.log(`  Complexity: ${sections} sections, ${argumentsPerSection} arguments each`);
  const mainThesis = await extractMainThesis(text2, outline);
  console.log("  Main thesis extracted");
  const [subTheses, auxiliaryArguments, critiques] = await Promise.all([
    extractSubTheses(text2, outline, mainThesis),
    extractAuxiliaryArguments(text2, outline, mainThesis),
    extractCritiques(text2, outline, mainThesis)
  ]);
  console.log("  Sub-theses, auxiliary arguments, and critiques extracted");
  const argumentPromises = [];
  for (let i = 0; i < sections; i++) {
    argumentPromises.push(extractSupportingArguments(text2, outline, mainThesis, i, sections, argumentsPerSection));
  }
  const argumentSections = await Promise.all(argumentPromises);
  const supportingArguments = argumentSections.flat();
  console.log(`  ${supportingArguments.length} supporting arguments extracted`);
  const conclusion = await generateConcludingFormulation(text2, mainThesis, subTheses, supportingArguments);
  console.log("  Concluding formulation generated");
  const diagram = {
    mainThesis,
    subTheses,
    supportingArguments,
    auxiliaryArguments,
    critiques,
    conclusion
  };
  console.log(`  Structured diagram complete`);
  return JSON.stringify(diagram);
}

// server/services/twoDocComparativeDiagramService.ts
init_openai();
async function extractDocumentAnalysis(text2, outline, title, otherTitle, isDocumentA) {
  const system = "You are an expert at analyzing argumentative structure and extracting the core logical moves of academic texts. Output valid JSON only.";
  const prompt = `
Analyze this document to extract its core argumentative structure.

DOCUMENT TITLE: ${title}
OTHER DOCUMENT FOR COMPARISON: ${otherTitle}

DOCUMENT OUTLINE:
${JSON.stringify(outline, null, 2)}

FULL TEXT:
${text2}

Extract the following elements as JSON:
{
  "title": "${title}",
  "domain": "The academic domain or field (e.g., 'Philosophy of Science', 'Psychology of Religion')",
  "centralThesis": "The main argument or thesis in 1-2 sentences",
  "conflationCriticized": {
    "claim": "What false conflation or error does this document criticize?",
    "quote": "A key quote illustrating this criticism (if available, otherwise paraphrase)"
  },
  "distinctionRestored": {
    "falseClaim": "The false claim being refuted",
    "trueClaim": "The correct claim that replaces it",
    "explanation": "Brief explanation of why this distinction matters"
  },
  "whatGetsRedeemed": "What insight or position is salvaged/redeemed once the false claim is corrected?",
  "keyMechanism": {
    "label": "The key explanatory concept (e.g., 'Role of Projection', 'Useful Fictions')",
    "description": "How this mechanism works in the argument",
    "quote": "A supporting quote if available"
  },
  "evaluationSummary": "How does the author evaluate their subject matter? What is endorsed vs criticized?"
}

Be precise and extract directly from the text. Use actual quotes when available.
`;
  const result = await chat(system, prompt, { temperature: 0.3, max_tokens: 2e3 });
  try {
    const jsonMatch = result.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return {
      title,
      domain: "Academic analysis",
      centralThesis: "Could not extract thesis",
      conflationCriticized: { claim: "Analysis pending", quote: "" },
      distinctionRestored: { falseClaim: "", trueClaim: "", explanation: "" },
      whatGetsRedeemed: "Analysis pending",
      keyMechanism: { label: "Key concept", description: "", quote: "" },
      evaluationSummary: "Analysis pending"
    };
  }
}
async function generateSharedTemplate(analysisA, analysisB, titleA, titleB) {
  const system = "You are an expert at identifying common argumentative patterns across different texts. Output valid JSON only.";
  const prompt = `
Given these two document analyses, identify the SHARED ARGUMENTATIVE TEMPLATE - the common logical structure or moves that both documents employ.

DOCUMENT A (${titleA}):
Central Thesis: ${analysisA.centralThesis}
Conflation Criticized: ${analysisA.conflationCriticized.claim}
Distinction Restored: FALSE: ${analysisA.distinctionRestored.falseClaim} \u2192 TRUE: ${analysisA.distinctionRestored.trueClaim}
What Gets Redeemed: ${analysisA.whatGetsRedeemed}

DOCUMENT B (${titleB}):
Central Thesis: ${analysisB.centralThesis}
Conflation Criticized: ${analysisB.conflationCriticized.claim}
Distinction Restored: FALSE: ${analysisB.distinctionRestored.falseClaim} \u2192 TRUE: ${analysisB.distinctionRestored.trueClaim}
What Gets Redeemed: ${analysisB.whatGetsRedeemed}

Output JSON:
{
  "description": "One sentence describing what both papers do (e.g., 'Both papers execute the same logical maneuver')",
  "steps": [
    "Step 1: What both papers do first",
    "Step 2: What both papers do second",
    "Step 3: What both papers do third",
    "Step 4: What both papers do fourth"
  ]
}

Identify 3-5 abstract steps that capture the shared argumentative pattern. Be specific about the logical structure.
`;
  const result = await chat(system, prompt, { temperature: 0.4, max_tokens: 1e3 });
  try {
    const jsonMatch = result.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return {
      description: "Both documents share a common analytical approach",
      steps: [
        "Step 1: Identify a problematic claim",
        "Step 2: Show why the claim is false",
        "Step 3: Identify a related true claim",
        "Step 4: Demonstrate what insight is preserved"
      ]
    };
  }
}
async function generateStructuralParallels(analysisA, analysisB, titleA, titleB) {
  const system = "You are an expert at comparative analysis. Output valid JSON only.";
  const prompt = `
Generate a table of ISOMORPHIC LOGICAL STRUCTURE between these two documents - parallel elements that serve the same function in each argument.

DOCUMENT A (${titleA}):
${JSON.stringify(analysisA, null, 2)}

DOCUMENT B (${titleB}):
${JSON.stringify(analysisB, null, 2)}

Output JSON array with 6-8 structural parallels:
[
  {
    "element": "The structural element name (e.g., 'The False Claim', 'The Hidden Truth', 'Why Conflation Occurs')",
    "documentA": "How this element manifests in Document A",
    "documentB": "How this element manifests in Document B"
  }
]

Include elements like:
- The False Claim
- The Hidden Truth
- Why Conflation Occurs
- The Objective Pole
- The Subjective Pole
- What Usefulness Requires
- The Central Error
- What Gets Preserved
`;
  const result = await chat(system, prompt, { temperature: 0.3, max_tokens: 2e3 });
  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return [
      { element: "The False Claim", documentA: "Analysis A", documentB: "Analysis B" },
      { element: "The Hidden Truth", documentA: "Analysis A", documentB: "Analysis B" },
      { element: "Why Conflation Occurs", documentA: "Analysis A", documentB: "Analysis B" },
      { element: "The Central Error", documentA: "Analysis A", documentB: "Analysis B" }
    ];
  }
}
async function generateKeyDivergences(analysisA, analysisB, titleA, titleB) {
  const system = "You are an expert at comparative analysis. Output valid JSON only.";
  const prompt = `
Identify KEY DIVERGENCES - the important ways these two documents differ despite their shared structure.

DOCUMENT A (${titleA}):
${JSON.stringify(analysisA, null, 2)}

DOCUMENT B (${titleB}):
${JSON.stringify(analysisB, null, 2)}

Output JSON array with 3-4 key divergences:
[
  {
    "title": "Name of the divergence (e.g., 'Direction of Reduction', 'Status of the Fiction')",
    "documentA": {
      "label": "Brief label for A's approach",
      "description": "1-2 sentence explanation"
    },
    "documentB": {
      "label": "Brief label for B's approach", 
      "description": "1-2 sentence explanation"
    }
  }
]

Focus on substantive differences in:
- Methodology
- Ontological commitments
- Direction of analysis
- What counts as evidence
- Ultimate conclusions
`;
  const result = await chat(system, prompt, { temperature: 0.4, max_tokens: 2e3 });
  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return [
      {
        title: "Methodological Approach",
        documentA: { label: "Approach A", description: "Description pending" },
        documentB: { label: "Approach B", description: "Description pending" }
      }
    ];
  }
}
async function generateSynthesis(analysisA, analysisB, sharedTemplate, titleA, titleB) {
  const system = "You are an expert at synthesizing insights from multiple texts. Output valid JSON only.";
  const prompt = `
Generate a SYNTHESIS that captures the master principle underlying both documents.

DOCUMENT A (${titleA}):
Central Thesis: ${analysisA.centralThesis}
Key Distinction: ${analysisA.distinctionRestored.falseClaim} \u2192 ${analysisA.distinctionRestored.trueClaim}

DOCUMENT B (${titleB}):
Central Thesis: ${analysisB.centralThesis}
Key Distinction: ${analysisB.distinctionRestored.falseClaim} \u2192 ${analysisB.distinctionRestored.trueClaim}

SHARED PATTERN: ${sharedTemplate.description}
${sharedTemplate.steps.join("\n")}

Output JSON:
{
  "masterPrinciple": "A single statement of the methodological principle both papers instantiate (e.g., 'When X appears to be Y, ask: What real distinction is being collapsed?')",
  "explanation": "1-2 sentences explaining this principle",
  "applicationA": "How Document A applies this principle (one sentence)",
  "applicationB": "How Document B applies this principle (one sentence)"
}

The synthesis should capture what both documents teach us about how to analyze claims and distinctions.
`;
  const result = await chat(system, prompt, { temperature: 0.5, max_tokens: 1e3 });
  try {
    const jsonMatch = result.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return {
      masterPrinciple: "Both documents reveal hidden distinctions within apparent identities",
      explanation: "The synthesis of these analyses shows a common analytical method.",
      applicationA: `${titleA} applies this to its domain`,
      applicationB: `${titleB} applies this to its domain`
    };
  }
}
async function generateComparativeDiagram(textA, textB, titleA, titleB) {
  console.log(`Generating comparative diagram for "${titleA}" and "${titleB}"`);
  const [outlineA, outlineB] = await Promise.all([
    generateStrictOutline(textA),
    generateStrictOutline(textB)
  ]);
  console.log("  Outlines generated for both documents");
  const [analysisA, analysisB] = await Promise.all([
    extractDocumentAnalysis(textA, outlineA, titleA, titleB, true),
    extractDocumentAnalysis(textB, outlineB, titleB, titleA, false)
  ]);
  console.log("  Document analyses extracted");
  const sharedTemplate = await generateSharedTemplate(analysisA, analysisB, titleA, titleB);
  console.log("  Shared template identified");
  const [structuralParallels, keyDivergences] = await Promise.all([
    generateStructuralParallels(analysisA, analysisB, titleA, titleB),
    generateKeyDivergences(analysisA, analysisB, titleA, titleB)
  ]);
  console.log("  Structural parallels and divergences analyzed");
  const synthesis = await generateSynthesis(analysisA, analysisB, sharedTemplate, titleA, titleB);
  console.log("  Synthesis generated");
  const diagram = {
    titleA,
    titleB,
    sharedTemplate,
    documentAAnalysis: analysisA,
    documentBAnalysis: analysisB,
    structuralParallels,
    keyDivergences,
    synthesis
  };
  console.log("  Comparative diagram complete");
  return JSON.stringify(diagram);
}

// server/coherenceRoutes.ts
init_db();
init_schema();
import { z as z2 } from "zod";
import { asc as asc4, eq as eq4 } from "drizzle-orm";

// server/coherence/engine.ts
init_db();
init_schema();
init_chunker();
import { z } from "zod";

// server/coherence/tractatusMemory.ts
init_db();
init_schema();
import { and as and2, asc as asc2, eq as eq2 } from "drizzle-orm";

// server/coherence/providerRouter.ts
init_openai();
init_anthropic();
init_deepseek();
init_perplexity();
init_grok();
async function routeChat(provider2, system, prompt, maxTokens = 4e3) {
  switch (provider2) {
    case "openai":
      return chat(system, prompt, { max_tokens: maxTokens });
    case "anthropic":
      return chat2(system, prompt);
    case "deepseek":
      return chat3(system, prompt);
    case "perplexity":
      return chat4(system, prompt);
    case "grok":
      return chat5(system, prompt);
    default:
      throw new Error(`Unsupported coherence provider: ${provider2}`);
  }
}

// server/coherence/tractatusMemory.ts
var unfencedMutation = async (_jobId, mutation) => mutation(db);
var ANTI_SYCOPHANCY_CLAUSES = `- Preserve every REJECTS entry verbatim. Do not soften, qualify, or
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
var protectedEntry = (value) => /\b(REJECTS|CONFLICT_FLAG):/.test(value);
var flat = (tree) => Object.entries(tree).map(([key2, value]) => `${key2}: ${value}`).join("\n");
var threshold = (tier) => tier === 1 ? 150 : 150 + tier * 50;
var key = (tree) => `${Object.keys(tree).length + 1}.0`;
function skeletonToTree(s) {
  const tree = { "0.0": `ASSERTS: ${s.thesis}` };
  let n = 1;
  for (const x of s.outline) tree[`0.${n++}`] = `ASSERTS: ${x}`;
  for (const x of s.keyTerms) tree[`0.${n++}`] = `KEY_TERM: "${x.term}" = ${x.definition}`;
  for (const x of s.commitmentLedger.asserts) tree[`0.${n++}`] = `ASSERTS: ${x}`;
  for (const x of s.commitmentLedger.rejects) tree[`0.${n++}`] = `REJECTS: ${x}`;
  for (const x of s.commitmentLedger.assumes) tree[`0.${n++}`] = `ASSUMES: ${x}`;
  for (const x of s.entities) tree[`0.${n++}`] = `ENTITY: ${x}`;
  return tree;
}
function selectBudgetedEntries(tree, budget) {
  const values = Object.entries(tree);
  const protectedValues = values.filter(([, v]) => protectedEntry(v));
  const normal = values.filter(([, v]) => !protectedEntry(v)).reverse();
  const chosen = [...protectedValues];
  let used = protectedValues.reduce((n, [k, v]) => n + k.length + v.length + 3, 0);
  for (const item of normal) {
    const size = item[0].length + item[1].length + 3;
    if (used + size <= budget) {
      chosen.push(item);
      used += size;
    }
  }
  return { tree: Object.fromEntries(chosen), exceedsBudget: used > budget };
}
function enforceHardBudget(tree, budget) {
  const ordered = [
    ...Object.entries(tree).filter(([, value]) => protectedEntry(value)),
    ...Object.entries(tree).filter(([, value]) => !protectedEntry(value)).reverse()
  ];
  const chosen = [];
  let used = 0;
  for (const entry of ordered) {
    const size = entry[0].length + entry[1].length + 3;
    if (used + size <= budget) {
      chosen.push(entry);
      used += size;
    }
  }
  return {
    tree: Object.fromEntries(chosen),
    omittedProtected: ordered.filter((entry) => protectedEntry(entry[1]) && !chosen.includes(entry)).length
  };
}
function entries(delta) {
  if (typeof delta === "string") return delta.split("\n").filter(Boolean);
  if (Array.isArray(delta)) return delta.map(String);
  if (delta && typeof delta === "object") return Object.entries(delta).flatMap(([tag, values]) => (Array.isArray(values) ? values : [values]).map((value) => `${tag.toUpperCase()}: ${String(value)}`));
  return [];
}
function parseTree(raw) {
  const cleaned = raw.replace(/```(?:json)?/gi, "").trim();
  const object = cleaned.match(/\{[\s\S]*\}/)?.[0];
  try {
    const parsed = JSON.parse(object ?? cleaned);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
var TractatusMemory = class {
  constructor(provider2 = "openai", warn = () => {
  }, mutate = unfencedMutation, chat7 = routeChat) {
    this.provider = provider2;
    this.warn = warn;
    this.mutate = mutate;
    this.chat = chat7;
  }
  async skeletonToTier0(skeleton, jobId, jobType) {
    const existing = await this.get(jobId, jobType, 0);
    if (existing) return existing;
    const tree = skeletonToTree(skeleton);
    const [created] = await this.mutate(
      jobId,
      (tx) => tx.insert(tractatusTiers).values({ jobId, jobType, tier: 0, tree, nodeCount: Object.keys(tree).length }).onConflictDoNothing().returning()
    );
    if (!created) return this.get(jobId, jobType, 0);
    return created;
  }
  async updateLiveTier(jobId, jobType, delta) {
    let live = await this.get(jobId, jobType, 1);
    if (!live) {
      [live] = await this.mutate(
        jobId,
        (tx) => tx.insert(tractatusTiers).values({ jobId, jobType, tier: 1, tree: {}, nodeCount: 0 }).onConflictDoNothing().returning()
      );
      if (!live) live = await this.get(jobId, jobType, 1);
    }
    if (!live) throw new Error("Live coherence memory could not be initialized.");
    const tree = { ...live.tree };
    for (const line of entries(delta)) tree[key(tree)] = line;
    await this.mutate(
      jobId,
      (tx) => tx.update(tractatusTiers).set({ tree, nodeCount: Object.keys(tree).length, lastUpdate: /* @__PURE__ */ new Date() }).where(eq2(tractatusTiers.id, live.id))
    );
    const compressed = Object.keys(tree).length >= threshold(1);
    if (compressed) await this.compressTier(jobId, jobType, 1);
    return { nodeCount: Object.keys(tree).length, compressed };
  }
  async compressTier(jobId, jobType, sourceTier) {
    if (sourceTier === 0) throw new Error("Tier 0 is immutable and cannot be compressed.");
    const source = await this.get(jobId, jobType, sourceTier);
    if (!source || source.nodeCount < threshold(sourceTier)) return false;
    await this.mutate(
      jobId,
      (tx) => tx.insert(tractatusArchives).values({ jobId, jobType, tier: sourceTier, treeSnapshot: source.tree, nodeCountAtSnapshot: source.nodeCount, reason: "pre_compression" })
    );
    const system = "You compress factual coherence memory. Return a JSON object of at most 80 flat tree nodes, no prose.";
    const prompt = `${ANTI_SYCOPHANCY_CLAUSES}

MEMORY:
${flat(source.tree)}`;
    let compressed;
    try {
      compressed = parseTree(await this.chat(this.provider, system, prompt, 8192));
    } catch {
      compressed = null;
    }
    if (!compressed) {
      try {
        compressed = parseTree(await this.chat(this.provider, system, "Return JSON only:\n" + prompt, 8192));
      } catch {
        compressed = null;
      }
    }
    if (!compressed) throw new Error("Memory compression failed twice; archived snapshot retained and live tier left unchanged.");
    for (const value of Object.values(source.tree).filter(protectedEntry)) if (!Object.values(compressed).includes(value)) compressed[key(compressed)] = value;
    let higher = await this.get(jobId, jobType, sourceTier + 1);
    const merged = { ...higher?.tree ?? {} };
    for (const value of Object.values(compressed)) merged[key(merged)] = value;
    if (higher) await this.mutate(
      jobId,
      (tx) => tx.update(tractatusTiers).set({ tree: merged, nodeCount: Object.keys(merged).length, lastUpdate: /* @__PURE__ */ new Date() }).where(eq2(tractatusTiers.id, higher.id))
    );
    else [higher] = await this.mutate(
      jobId,
      (tx) => tx.insert(tractatusTiers).values({ jobId, jobType, tier: sourceTier + 1, tree: merged, nodeCount: Object.keys(merged).length, parentTierId: source.id }).onConflictDoNothing().returning()
    );
    const retained = Object.entries(source.tree).slice(-30);
    await this.mutate(
      jobId,
      (tx) => tx.update(tractatusTiers).set({ tree: Object.fromEntries(retained), nodeCount: retained.length, compressionCount: source.compressionCount + 1, lastUpdate: /* @__PURE__ */ new Date() }).where(eq2(tractatusTiers.id, source.id))
    );
    if (Object.keys(merged).length >= threshold(sourceTier + 1)) await this.compressTier(jobId, jobType, sourceTier + 1);
    return true;
  }
  async loadAllTiers(jobId, jobType) {
    return db.select().from(tractatusTiers).where(and2(eq2(tractatusTiers.jobId, jobId), eq2(tractatusTiers.jobType, jobType))).orderBy(asc2(tractatusTiers.tier));
  }
  async buildTieredPromptContext(jobId, jobType) {
    const tiers = await this.loadAllTiers(jobId, jobType);
    const budgets = /* @__PURE__ */ new Map([[0, 5500], [1, 4500], [2, 2300]]);
    let deep = 1200;
    const parts = [];
    for (const tier of tiers) {
      const budget = budgets.get(tier.tier) ?? deep;
      if (tier.tier >= 3) deep = 0;
      const selected = selectBudgetedEntries(tier.tree, budget);
      if (selected.exceedsBudget) this.warn(`Tractatus tier ${tier.tier} exceeds its budget to preserve REJECTS/CONFLICT_FLAG entries.`);
      const bounded = enforceHardBudget(selected.tree, budget);
      const pagingNotice = bounded.omittedProtected ? `
[${bounded.omittedProtected} additional protected entries are carried losslessly through paged synthesis.]` : "";
      parts.push(`TIER ${tier.tier}
${flat(bounded.tree)}${pagingNotice}`);
    }
    return parts.join("\n\n");
  }
  async buildProtectedPages(jobId, jobType, pageBudget = 5e3) {
    const tiers = await this.loadAllTiers(jobId, jobType);
    const rows = tiers.flatMap((tier) => Object.entries(tier.tree).filter(([, value]) => protectedEntry(value)).map(([key2, value]) => `TIER ${tier.tier}:${key2}: ${value}`));
    const pages = [];
    let page = "";
    for (const row of rows) {
      if (row.length > pageBudget) throw new Error("A protected commitment exceeds the bounded synthesis page size; the job cannot safely continue.");
      if (page && page.length + row.length + 1 > pageBudget) {
        pages.push(page);
        page = "";
      }
      page += `${page ? "\n" : ""}${row}`;
    }
    if (page) pages.push(page);
    return pages;
  }
  async auditChunkAgainstMemory(text2, jobId, jobType) {
    const evidence = (await this.loadAllTiers(jobId, jobType)).flatMap((t) => Object.values(t.tree));
    const claims = text2.split(/(?<=[.!?])\s+/).filter((x) => x.trim()).map((claim) => {
      const tokens = claim.toLowerCase().match(/[a-z0-9]{4,}/g) ?? [];
      const matching = evidence.filter((e) => tokens.filter((t) => e.toLowerCase().includes(t)).length >= Math.min(2, tokens.length));
      const contradiction = evidence.filter((e) => e.startsWith("REJECTS:") && tokens.some((t) => e.toLowerCase().includes(t)));
      return { text: claim, status: contradiction.length ? "CONTRADICTED" : matching.length ? "VERIFIED" : "UNVERIFIABLE", evidence: contradiction.length ? contradiction : matching };
    });
    return { claims, summary: { verified: claims.filter((c) => c.status === "VERIFIED").length, contradicted: claims.filter((c) => c.status === "CONTRADICTED").length, unverifiable: claims.filter((c) => c.status === "UNVERIFIABLE").length } };
  }
  async get(jobId, jobType, tier) {
    const [row] = await db.select().from(tractatusTiers).where(and2(eq2(tractatusTiers.jobId, jobId), eq2(tractatusTiers.jobType, jobType), eq2(tractatusTiers.tier, tier)));
    return row;
  }
};

// server/coherence/engine.ts
init_authContext();
import { createHash as createHash2, randomUUID } from "node:crypto";
import { and as and3, asc as asc3, eq as eq3, gt, inArray, isNull as isNull2, lt, or } from "drizzle-orm";
import { AsyncLocalStorage as AsyncLocalStorage2 } from "node:async_hooks";
var operationSchema = z.enum(["query", "tractatus", "rewrite", "podcast", "test", "outline", "study-guide", "literature-review", "summary", "thesis-analysis", "diagram", "chat", "synthesize"]);
var MAX_REQUEST_CHARS = 24e3;
var MAX_MAP_WORDS = 3200;
var skeletonSchema = z.object({ thesis: z.string(), outline: z.array(z.string()), keyTerms: z.array(z.object({ term: z.string(), definition: z.string() })), commitmentLedger: z.object({ asserts: z.array(z.string()), rejects: z.array(z.string()), assumes: z.array(z.string()) }), entities: z.array(z.string()), audienceParams: z.string().optional(), rigorLevel: z.string().optional() });
var hash = (value) => createHash2("sha256").update(value).digest("hex");
function packByCharacters(values, budget) {
  const groups = [];
  let group = [];
  let used = 0;
  for (const value of values) {
    if (value.length > budget) throw new Error("A generated artifact exceeded the next-stage request budget; it remains stored for retry.");
    if (group.length && used + value.length + 5 > budget) {
      groups.push(group);
      group = [];
      used = 0;
    }
    group.push(value);
    used += value.length + 5;
  }
  if (group.length) groups.push(group);
  return groups;
}
var operationGuidance = (operation) => ({
  query: "Answer the question with numbered findings and cite source segment/page metadata.",
  tractatus: "Emit a flat, structured Tractatus tree using only approved tags.",
  rewrite: "Rewrite while preserving commitments and explicit conflicts.",
  podcast: "Create a speaker-ready episode script with sections.",
  test: "Create questions, answers, and rationales.",
  outline: "Create a hierarchical outline.",
  "study-guide": "Create concepts, review prompts, and explanations.",
  "literature-review": "Compare claims, evidence, and limitations.",
  summary: "Summarize claims and caveats.",
  "thesis-analysis": "Analyze thesis, support, objections, and assumptions.",
  diagram: "Return a structured diagram specification.",
  chat: "Answer the user's document question directly.",
  synthesize: "Synthesize faithfully."
})[operation];
function protectedSourceExcerpts(value) {
  const excerpts = [];
  for (const sentence of value.split(/(?<=[.!?])\s+|\n+/)) {
    const clean = sentence.trim();
    if (clean && /\b(rejects?|rejected|denies?|refutes?|never|must not|cannot|fails?|false|counterexample|contradict(?:s|ion|ory)?)\b/i.test(clean)) excerpts.push(clean);
  }
  return excerpts;
}
function mergeProtectedCommitments(skeleton, protectedExcerpts) {
  const rejects = Array.from(/* @__PURE__ */ new Set([...skeleton.commitmentLedger.rejects, ...protectedExcerpts]));
  return { ...skeleton, commitmentLedger: { ...skeleton.commitmentLedger, rejects } };
}
function parseBoundaryDirectives(value) {
  try {
    const candidate = value.match(/\[[\s\S]*\]/)?.[0] ?? "";
    const parsed = JSON.parse(candidate);
    return parsed.filter((item) => Number.isInteger(item.afterUnit) && typeof item.directive === "string").map((item) => ({ afterUnit: Number(item.afterUnit), directive: String(item.directive).trim() || "NO_REPAIR" }));
  } catch {
    return [];
  }
}
var CoherenceEngine = class {
  constructor(provider2 = "openai", chat7 = routeChat) {
    this.provider = provider2;
    this.chat = chat7;
  }
  async plan(documentId, text2 = "", scope) {
    const drafts = await this.ensureDocumentSegments(documentId, text2);
    const selected = scope ? drafts.filter((s) => s.segmentIndex >= scope.fromSegment - 1 && s.segmentIndex <= scope.toSegment - 1) : drafts;
    if (!selected.length) throw new Error("The requested segment range is empty.");
    const hierarchy = planHierarchy(selected.length);
    return { order: hierarchy.direct ? ["Direct response"] : ["Map document", "Process segments", "Synthesize recursively"], segments: selected.length, hierarchyOrder: hierarchy.maxOrder, estimatedModelCalls: selected.length + (hierarchy.direct ? 1 : Math.ceil(selected.length / 8) + 2), estimatedSeconds: selected.length * 12 + 10, warning: selected.length > 60 ? "Large range: processing is bounded and may take several minutes." : void 0, totalWords: selected.reduce((n, s) => n + s.wordCount, 0), hierarchy, drafts: selected };
  }
  async start(documentId, text2, operation, instructions = "", provider2 = this.provider, scope) {
    const planned = await this.plan(documentId, text2, scope);
    const persisted = planned.drafts;
    const job = await db.transaction(async (tx) => {
      const [created] = await tx.insert(coherenceJobs).values({ userId: currentUserId(), documentId, operation, provider: provider2, instructions, hierarchy: planned.hierarchy, progress: { completed: 0, total: planned.segments, phase: "planned", warnings: [], driftAlerts: [] } }).returning();
      for (let offset = 0; offset < persisted.length; offset += 250) {
        await tx.insert(coherenceJobUnits).values(persisted.slice(offset, offset + 250).map((segment, index2) => ({
          jobId: created.id,
          unitIndex: offset + index2,
          order: 0,
          segmentIds: [segment.id],
          inputChecksum: segment.checksum
        })));
      }
      return created;
    });
    void this.run(job.id);
    return job;
  }
  async planComposite(documentIds) {
    const segments = await this.ensureCompositeSegments(documentIds);
    const hierarchy = planHierarchy(segments.length);
    const mapCalls = hierarchy.direct ? 0 : Math.ceil(segments.reduce((sum, segment) => sum + segment.wordCount, 0) / MAX_MAP_WORDS);
    return {
      order: hierarchy.direct ? ["Direct response"] : ["Map both documents", "Process source segments", "Audit boundaries", "Synthesize recursively"],
      segments: segments.length,
      hierarchyOrder: hierarchy.maxOrder,
      estimatedModelCalls: segments.length + mapCalls + Math.ceil(Math.max(0, segments.length - 1) / 8) + 2,
      estimatedSeconds: segments.length * 12 + mapCalls * 10 + 20,
      warning: segments.length > 60 ? "Large comparison: use segment ranges in the individual document workspace when possible." : void 0,
      totalWords: segments.reduce((sum, segment) => sum + segment.wordCount, 0),
      hierarchy
    };
  }
  async startComposite(documentIds, operation, instructions = "", provider2 = this.provider) {
    const segments = await this.ensureCompositeSegments(documentIds);
    const hierarchy = planHierarchy(segments.length);
    const job = await db.transaction(async (tx) => {
      const [created] = await tx.insert(coherenceJobs).values({
        userId: currentUserId(),
        documentId: documentIds[0],
        operation,
        provider: provider2,
        instructions,
        input: { documentIds },
        hierarchy,
        progress: { completed: 0, total: segments.length, phase: "planned", warnings: [], driftAlerts: [] }
      }).returning();
      for (let offset = 0; offset < segments.length; offset += 250) {
        await tx.insert(coherenceJobUnits).values(segments.slice(offset, offset + 250).map((segment, index2) => ({
          jobId: created.id,
          unitIndex: offset + index2,
          order: 0,
          segmentIds: [segment.id],
          inputChecksum: segment.checksum
        })));
      }
      return created;
    });
    void this.run(job.id);
    return job;
  }
  async run(jobId) {
    const runnerToken = randomUUID();
    const claimedAt = /* @__PURE__ */ new Date();
    const [job] = await db.update(coherenceJobs).set({
      runnerToken,
      runnerHeartbeatAt: claimedAt,
      runnerLeaseExpiresAt: new Date(claimedAt.getTime() + RUNNER_LEASE_MS),
      updatedAt: claimedAt
    }).where(and3(
      eq3(coherenceJobs.id, jobId),
      or(isNull2(coherenceJobs.runnerToken), lt(coherenceJobs.runnerLeaseExpiresAt, claimedAt)),
      inArray(coherenceJobs.status, ["planned", "skeleton", "processing", "synthesizing"])
    )).returning();
    if (!job) return;
    const heartbeat = setInterval(() => {
      void this.renewLease(jobId, runnerToken).catch(() => {
      });
    }, RUNNER_HEARTBEAT_MS);
    heartbeat.unref();
    try {
      await runnerContext.run({ jobId, runnerToken }, async () => {
        await this.fencedJobUpdate(jobId, { status: "skeleton", updatedAt: /* @__PURE__ */ new Date(), error: null });
        const unitRows = await db.select().from(coherenceJobUnits).where(eq3(coherenceJobUnits.jobId, jobId));
        const segmentIds = unitRows.flatMap((u) => u.segmentIds);
        const unorderedSegments = await db.select().from(documentSegments).where(inArray(documentSegments.id, segmentIds));
        const segmentsById = new Map(unorderedSegments.map((segment) => [segment.id, segment]));
        const segments = segmentIds.map((id) => segmentsById.get(id)).filter((segment) => Boolean(segment));
        if (!segments.length) throw new Error("No durable segments found. Re-plan this document before starting.");
        if (job.hierarchy.direct) {
          await this.processDirect(jobId, segments[0].text);
          return;
        }
        const skeleton = job.skeleton ? skeletonSchema.parse(job.skeleton) : await this.extractSkeletonFromSegments(jobId, segments, job.instructions ?? "", job.provider);
        await this.fencedJobUpdate(jobId, { skeleton, status: "processing", updatedAt: /* @__PURE__ */ new Date() });
        const memory = new TractatusMemory(
          job.provider,
          () => {
          },
          (memoryJobId, mutation) => this.fencedMutation(memoryJobId, mutation),
          (provider2, system, prompt, maxTokens) => this.callProvider(jobId, provider2, system, prompt, maxTokens)
        );
        await memory.skeletonToTier0(skeleton, jobId, job.operation);
        const units = await db.select().from(coherenceJobUnits).where(and3(eq3(coherenceJobUnits.jobId, jobId), eq3(coherenceJobUnits.order, 0))).orderBy(asc3(coherenceJobUnits.unitIndex));
        for (const unit of units) await this.processUnit(jobId, unit.id, skeleton, memory);
        await this.auditBoundaries(jobId, memory);
        await this.synthesize(jobId, skeleton, memory);
      });
    } catch (error) {
      if (error instanceof RunnerLeaseLostError) return;
      if ((await this.requireJob(jobId)).cancelRequested) {
        await this.fencedJobUpdateForToken(jobId, runnerToken, { status: "cancelled", updatedAt: /* @__PURE__ */ new Date() });
        return;
      }
      await this.fencedJobUpdateForToken(jobId, runnerToken, { status: "failed", error: error instanceof Error ? error.message : "Unknown coherence failure", updatedAt: /* @__PURE__ */ new Date() });
    } finally {
      clearInterval(heartbeat);
      await db.update(coherenceJobs).set({ runnerToken: null, runnerLeaseExpiresAt: null, runnerHeartbeatAt: null, updatedAt: /* @__PURE__ */ new Date() }).where(and3(
        eq3(coherenceJobs.id, jobId),
        eq3(coherenceJobs.runnerToken, runnerToken),
        gt(coherenceJobs.runnerLeaseExpiresAt, /* @__PURE__ */ new Date())
      ));
    }
  }
  async cancel(jobId) {
    await this.requireJob(jobId);
    await db.update(coherenceJobs).set({ cancelRequested: true, status: "cancelling", updatedAt: /* @__PURE__ */ new Date() }).where(eq3(coherenceJobs.id, jobId));
  }
  async resume(jobId) {
    await this.requireJob(jobId);
    const [resumed] = await db.update(coherenceJobs).set({
      cancelRequested: false,
      status: "planned",
      error: null,
      providerCallKey: null,
      providerCallStartedAt: null,
      updatedAt: /* @__PURE__ */ new Date()
    }).where(and3(eq3(coherenceJobs.id, jobId), isNull2(coherenceJobs.runnerToken), inArray(coherenceJobs.status, ["failed", "cancelled"]))).returning();
    if (!resumed) {
      const job = await this.requireJob(jobId);
      throw new Error(job.status === "complete" ? "This job is already complete." : "This job is already running.");
    }
    void this.run(jobId);
  }
  async status(jobId) {
    const job = await this.requireJob(jobId);
    const units = await db.select().from(coherenceJobUnits).where(eq3(coherenceJobUnits.jobId, jobId));
    const artifacts = await db.select().from(coherenceArtifacts).where(eq3(coherenceArtifacts.jobId, jobId)).orderBy(asc3(coherenceArtifacts.createdAt));
    const status = { planned: "queued", skeleton: "running", processing: "running", synthesizing: "running", complete: "completed", failed: "failed", cancelled: "cancelled", cancelling: "running" }[job.status] ?? "paused";
    return {
      id: job.id,
      jobId: job.id,
      status,
      phase: job.status,
      current: units.filter((u) => u.status === "complete").length,
      total: units.length,
      warnings: job.progress.warnings ?? [],
      driftAlerts: job.progress.driftAlerts ?? [],
      excerpts: artifacts.filter((a) => a.kind === "unit-output").slice(-3).map((a) => a.content.slice(0, 400)),
      provenance: artifacts.slice(-20).map((artifact) => ({
        kind: artifact.kind,
        unitId: artifact.unitId,
        checksum: artifact.checksum,
        data: artifact.data
      })),
      output: artifacts.find((a) => a.id === job.finalArtifactId)?.content ?? "",
      error: job.error ?? void 0
    };
  }
  async audit(jobId, text2) {
    const job = await this.requireJob(jobId);
    return new TractatusMemory(job.provider).auditChunkAgainstMemory(text2, jobId, job.operation);
  }
  async processDirect(jobId, source) {
    const job = await this.requireJob(jobId);
    if (job.cancelRequested) throw new Error("Job cancelled by request.");
    const [unit] = await db.select().from(coherenceJobUnits).where(eq3(coherenceJobUnits.jobId, jobId));
    const [existing] = await db.select().from(coherenceArtifacts).where(and3(eq3(coherenceArtifacts.jobId, jobId), eq3(coherenceArtifacts.kind, "final")));
    if (existing) {
      await this.finishWithArtifact(jobId, existing.id, unit?.id);
      return;
    }
    const prompt = `OPERATION: ${job.operation}
${operationGuidance(job.operation)}
INSTRUCTIONS: ${job.instructions ?? ""}
${ANTI_SYCOPHANCY_CLAUSES}

SOURCE:
${source}`;
    if (prompt.length > MAX_REQUEST_CHARS) throw new Error("Direct input exceeded its request budget; use hierarchical processing.");
    const output = await this.callProvider(jobId, job.provider, "Complete the requested document operation faithfully.", prompt);
    if (!output.trim()) throw new Error("Provider returned an empty direct result.");
    if ((await this.requireJob(jobId)).cancelRequested) throw new Error("Job cancelled by request.");
    let [artifact] = await this.fencedMutation(
      jobId,
      (tx) => tx.insert(coherenceArtifacts).values({
        jobId,
        unitId: unit?.id,
        kind: "final",
        inputKey: "final",
        content: output,
        checksum: hash(output),
        data: { order: 0 }
      }).onConflictDoNothing().returning()
    );
    if (!artifact) {
      [artifact] = await db.select().from(coherenceArtifacts).where(and3(eq3(coherenceArtifacts.jobId, jobId), eq3(coherenceArtifacts.kind, "final"), eq3(coherenceArtifacts.inputKey, "final")));
    }
    if (!artifact) throw new Error("The final artifact could not be checkpointed.");
    await this.finishWithArtifact(jobId, artifact.id, unit?.id);
  }
  async processUnit(jobId, unitId, skeleton, memory) {
    const job = await this.requireJob(jobId);
    if (job.cancelRequested) throw new Error("Job cancelled by request.");
    const [unit] = await db.select().from(coherenceJobUnits).where(eq3(coherenceJobUnits.id, unitId));
    if (!unit || unit.status === "complete") return;
    const segments = await db.select().from(documentSegments).where(inArray(documentSegments.id, unit.segmentIds));
    if (!segments.length) throw new Error(`Unit ${unitId} references missing durable segments.`);
    const [existingArtifact] = await db.select().from(coherenceArtifacts).where(and3(eq3(coherenceArtifacts.unitId, unitId), eq3(coherenceArtifacts.kind, "unit-output")));
    let artifact = existingArtifact;
    let output = existingArtifact?.content ?? "";
    if (!artifact) {
      const context = await memory.buildTieredPromptContext(jobId, job.operation);
      const source = segments.map((s) => `[Document ${s.documentId}; source segment ${s.segmentIndex + 1}; pages ${s.pageStart ?? "unknown"}-${s.pageEnd ?? "unknown"}]
${s.text}`).join("");
      const prompt = `OPERATION: ${job.operation}
${operationGuidance(job.operation)}
INSTRUCTIONS: ${job.instructions ?? ""}
${ANTI_SYCOPHANCY_CLAUSES}

MEMORY:
${context}

SOURCE SEGMENT:
${source}

Return result then DELTA_JSON: {"asserts":[],"rejects":[],"assumes":[],"open":[],"key_term":[],"entity":[],"conflict_flag":[]}.`;
      if (prompt.length > MAX_REQUEST_CHARS) throw new Error("A bounded unit exceeded the request limit; re-plan with smaller segments.");
      await this.fencedMutation(
        jobId,
        (tx) => tx.update(coherenceJobUnits).set({ status: "processing", attempts: unit.attempts + 1, prompt, updatedAt: /* @__PURE__ */ new Date() }).where(eq3(coherenceJobUnits.id, unitId))
      );
      output = await this.callProvider(jobId, job.provider, "Produce a coherent bounded document unit in at most 800 words; explicitly flag conflicts.", prompt, 1200);
      if (!output.trim()) throw new Error(`Provider returned an empty result for unit ${unit.unitIndex}.`);
      [artifact] = await this.fencedMutation(
        jobId,
        (tx) => tx.insert(coherenceArtifacts).values({
          jobId,
          unitId,
          kind: "unit-output",
          content: output,
          checksum: hash(output),
          data: {
            words: wordCount(output),
            segmentIds: unit.segmentIds,
            source: segments.map((segment) => ({
              documentId: segment.documentId,
              segmentIndex: segment.segmentIndex,
              pageStart: segment.pageStart,
              pageEnd: segment.pageEnd,
              checksum: segment.checksum
            }))
          }
        }).returning()
      );
    }
    if (!artifact) throw new Error(`Unit ${unit.unitIndex} did not produce a durable artifact.`);
    await this.fencedMutation(
      jobId,
      (tx) => tx.update(coherenceJobUnits).set({ status: "processing", outputArtifactId: artifact.id, updatedAt: /* @__PURE__ */ new Date() }).where(eq3(coherenceJobUnits.id, unitId))
    );
    const deltaMatch = output.match(/DELTA_JSON:\s*(\{[\s\S]*\})\s*$/);
    let delta = { open: ["Delta extraction unavailable; review unit artifact."] };
    try {
      if (deltaMatch) delta = JSON.parse(deltaMatch[1]);
    } catch {
    }
    const memoryUpdate = unit.memoryApplied ? { compressed: false } : await memory.updateLiveTier(jobId, job.operation, delta);
    await this.fencedMutation(
      jobId,
      (tx) => tx.update(coherenceJobUnits).set({ status: "complete", memoryApplied: true, outputArtifactId: artifact.id, updatedAt: /* @__PURE__ */ new Date() }).where(eq3(coherenceJobUnits.id, unitId))
    );
    const allUnits = await db.select({ status: coherenceJobUnits.status }).from(coherenceJobUnits).where(eq3(coherenceJobUnits.jobId, jobId));
    const complete = allUnits.filter((item) => item.status === "complete").length;
    const latest = await this.requireJob(jobId);
    const warnings = memoryUpdate.compressed ? [...latest.progress.warnings ?? [], "Tractatus memory compressed; archive snapshot retained."] : latest.progress.warnings ?? [];
    await this.fencedJobUpdate(jobId, { progress: { completed: complete, total: allUnits.length, phase: "processing", warnings, driftAlerts: latest.progress.driftAlerts ?? [] }, updatedAt: /* @__PURE__ */ new Date() });
  }
  async synthesize(jobId, skeleton, memory) {
    const job = await this.requireJob(jobId);
    if (job.cancelRequested) throw new Error("Job cancelled by request.");
    await this.fencedJobUpdate(jobId, { status: "synthesizing", updatedAt: /* @__PURE__ */ new Date() });
    const [existingFinal] = await db.select().from(coherenceArtifacts).where(and3(eq3(coherenceArtifacts.jobId, jobId), eq3(coherenceArtifacts.kind, "final")));
    if (existingFinal) {
      await this.finishWithArtifact(jobId, existingFinal.id);
      return;
    }
    const artifacts = await db.select().from(coherenceArtifacts).where(and3(eq3(coherenceArtifacts.jobId, jobId), eq3(coherenceArtifacts.kind, "unit-output"))).orderBy(asc3(coherenceArtifacts.createdAt));
    const audits = await db.select().from(coherenceArtifacts).where(and3(eq3(coherenceArtifacts.jobId, jobId), eq3(coherenceArtifacts.kind, "boundary-audit"))).orderBy(asc3(coherenceArtifacts.createdAt));
    const repairDirectives = audits.filter((audit) => !/\bNO_REPAIR\b/i.test(audit.content)).map((audit) => audit.content).join("\n\n").slice(-3e3);
    if (job.operation === "tractatus") {
      const tiers = await memory.loadAllTiers(jobId, job.operation);
      const final2 = tiers.map(
        (tier) => `TIER ${tier.tier}
${Object.entries(tier.tree).map(([key2, value]) => `${key2}: ${value}`).join("\n")}`
      ).join("\n\n");
      const [artifact2] = await this.fencedMutation(
        jobId,
        (tx) => tx.insert(coherenceArtifacts).values({ jobId, kind: "final", inputKey: "final", content: final2, checksum: hash(final2), data: { levels: 0, format: "tractatus-tree" } }).onConflictDoNothing().returning()
      );
      if (!artifact2) throw new RunnerLeaseLostError(jobId);
      await this.finishWithArtifact(jobId, artifact2.id);
      return;
    }
    if (job.operation === "rewrite") {
      const repairs = await db.select().from(coherenceArtifacts).where(and3(eq3(coherenceArtifacts.jobId, jobId), eq3(coherenceArtifacts.kind, "boundary-repair")));
      const repairsAfter = /* @__PURE__ */ new Map();
      for (const repair of repairs) {
        const afterUnit = Number(repair.data.insertAfterUnit);
        repairsAfter.set(afterUnit, [...repairsAfter.get(afterUnit) ?? [], repair.content]);
      }
      const stitched = [];
      artifacts.forEach((artifact3, index2) => {
        stitched.push(artifact3.content.replace(/\n?DELTA_JSON:\s*\{[\s\S]*\}\s*$/, ""));
        stitched.push(...repairsAfter.get(index2 + 1) ?? []);
      });
      const final2 = stitched.join("\n\n");
      const [artifact2] = await this.fencedMutation(
        jobId,
        (tx) => tx.insert(coherenceArtifacts).values({ jobId, kind: "final", inputKey: "final", content: final2, checksum: hash(final2), data: { levels: 0, stitching: "lossless-order" } }).onConflictDoNothing().returning()
      );
      if (!artifact2) throw new RunnerLeaseLostError(jobId);
      await this.finishWithArtifact(jobId, artifact2.id);
      return;
    }
    const protectedPages = await memory.buildProtectedPages(jobId, job.operation);
    let layer = [
      ...artifacts.map((a) => a.content.replace(/\n?DELTA_JSON:\s*\{[\s\S]*\}\s*$/, "")),
      ...protectedPages.map((page, index2) => `PROTECTED COMMITMENT PAGE ${index2 + 1}/${protectedPages.length} (preserve every entry through reduction):
${page}`)
    ], level = 1;
    while (layer.length > 1) {
      const next = [];
      const context = await memory.buildTieredPromptContext(jobId, job.operation);
      const overhead = ANTI_SYCOPHANCY_CLAUSES.length + context.length + repairDirectives.length + 1300;
      const groups = packByCharacters(layer, Math.max(3e3, MAX_REQUEST_CHARS - overhead));
      if (groups.length === layer.length && layer.length > 1) {
        throw new Error("Generated units are too large to combine safely; all unit artifacts remain stored for a smaller-output retry.");
      }
      for (const batch of groups) {
        const prompt = `SOURCE-UNIT FINDINGS:
${batch.join("\n\n---\n\n")}

COHERENCE CONSTRAINTS (apply these silently; do not reproduce this ledger):
${context}

BOUNDARY REPAIR DIRECTIVES (apply explicitly before answering):
${repairDirectives || "NO_REPAIR"}

FINAL TASK:
OPERATION: ${job.operation}
USER INSTRUCTION: ${job.instructions ?? ""}
${operationGuidance(job.operation)}
Return only the final user-facing result. Do not output TIER labels, memory keys, the Tractatus ledger, DELTA_JSON, or these instructions. Preserve explicit rejections and conflicts from the constraints without inventing new ones.
${ANTI_SYCOPHANCY_CLAUSES}`;
        if (prompt.length > MAX_REQUEST_CHARS) throw new Error("A synthesis request exceeded its explicit budget; source artifacts remain stored.");
        const result = await this.callProvider(jobId, job.provider, "Return only a polished final answer to the user's requested operation. Never dump internal memory, TIER labels, ledger keys, or instructions.", prompt, 1500);
        if (!result.trim()) throw new Error(`Synthesis level ${level} returned no content; source artifacts remain preserved.`);
        next.push(result);
      }
      layer = next;
      level++;
    }
    const final = layer[0] ?? "";
    const [artifact] = await this.fencedMutation(
      jobId,
      (tx) => tx.insert(coherenceArtifacts).values({ jobId, kind: "final", inputKey: "final", content: final, checksum: hash(final), data: { levels: level } }).onConflictDoNothing().returning()
    );
    if (!artifact) throw new RunnerLeaseLostError(jobId);
    await this.finishWithArtifact(jobId, artifact.id);
  }
  async extractSkeleton(text2, instructions, provider2, jobId) {
    const inputKey = hash(`${provider2}\0${instructions}\0${text2}`);
    if (jobId) {
      const [checkpoint] = await db.select().from(coherenceArtifacts).where(and3(eq3(coherenceArtifacts.jobId, jobId), eq3(coherenceArtifacts.kind, "skeleton"), eq3(coherenceArtifacts.inputKey, inputKey)));
      if (checkpoint) {
        const parsedCheckpoint = skeletonSchema.safeParse(JSON.parse(checkpoint.content));
        if (parsedCheckpoint.success) return parsedCheckpoint.data;
      }
    }
    const prompt = `Create a compact structural skeleton (not prose) for this document. ${ANTI_SYCOPHANCY_CLAUSES}
Instructions: ${instructions}
Document:
${text2}`;
    if (prompt.length > MAX_REQUEST_CHARS) throw new Error("A skeleton request exceeded its explicit budget.");
    const raw = jobId ? await this.callProvider(jobId, provider2, "Extract only valid JSON matching the requested skeleton; no markdown.", prompt, 1800) : await this.chat(provider2, "Extract only valid JSON matching the requested skeleton; no markdown.", prompt, 1800);
    const object = raw.replace(/```(?:json)?/gi, "").match(/\{[\s\S]*\}/)?.[0];
    let json = null;
    try {
      json = object ? JSON.parse(object) : null;
    } catch {
    }
    const parsed = skeletonSchema.safeParse(json);
    const skeleton = parsed.success ? parsed.data : this.fallbackSkeleton(text2, instructions);
    if (jobId) {
      await this.fencedMutation(
        jobId,
        (tx) => tx.insert(coherenceArtifacts).values({
          jobId,
          kind: "skeleton",
          inputKey,
          content: JSON.stringify(skeleton),
          checksum: hash(JSON.stringify(skeleton)),
          data: { provider: provider2 }
        }).onConflictDoNothing()
      );
    }
    return skeleton;
  }
  async extractSkeletonFromSegments(jobId, segments, instructions, provider2) {
    const protectedExcerpts = segments.flatMap((segment) => protectedSourceExcerpts(segment.text));
    if (segments.length === 1) return mergeProtectedCommitments(await this.extractSkeleton(segments[0].text.slice(0, MAX_REQUEST_CHARS), instructions, provider2, jobId), protectedExcerpts);
    const existing = await db.select().from(coherenceArtifacts).where(and3(eq3(coherenceArtifacts.jobId, jobId), eq3(coherenceArtifacts.kind, "leaf-map"))).orderBy(asc3(coherenceArtifacts.createdAt));
    const totalWords = segments.reduce((sum, segment) => sum + segment.wordCount, 0);
    const existingWords = existing.reduce((sum, artifact) => sum + Number(artifact.data?.words ?? 0), 0);
    if (existing.length && existingWords >= totalWords) {
      return mergeProtectedCommitments(await this.reduceMaps(jobId, existing.map((artifact) => artifact.content), instructions, provider2), protectedExcerpts);
    }
    const maps = [];
    let bucket = "", words = 0;
    let sourceSegmentIds = [];
    const mapBucket = async () => {
      if (!bucket) return;
      const inputChecksum = hash(bucket);
      const cached = existing.find((artifact) => artifact.inputKey === inputChecksum || artifact.data?.inputChecksum === inputChecksum);
      if (cached) maps.push(cached.content);
      else {
        const mapPrompt = `${ANTI_SYCOPHANCY_CLAUSES}

Map claims, terms, REJECTS, and conflicts with source segment labels. Quote negative commitments verbatim.
${bucket}`;
        if (mapPrompt.length > MAX_REQUEST_CHARS) throw new Error("A leaf-map request exceeded its explicit budget.");
        const map = await this.callProvider(jobId, provider2, "Return a compact factual map under 700 words. Preserve verbatim REJECTS and source labels.", mapPrompt, 1e3);
        maps.push(map);
        await this.fencedMutation(
          jobId,
          (tx) => tx.insert(coherenceArtifacts).values({ jobId, kind: "leaf-map", inputKey: inputChecksum, content: map, checksum: hash(map), data: { words, sourceSegmentIds, inputChecksum } }).onConflictDoNothing()
        );
      }
      bucket = "";
      words = 0;
      sourceSegmentIds = [];
    };
    for (const segment of segments) {
      if ((await this.requireJob(jobId)).cancelRequested) throw new Error("Job cancelled by request.");
      const labeled = `[Source segment ${segment.id}]
${segment.text}`;
      if (bucket && (words + segment.wordCount > MAX_MAP_WORDS || bucket.length + labeled.length > MAX_REQUEST_CHARS - ANTI_SYCOPHANCY_CLAUSES.length - 700)) await mapBucket();
      bucket += labeled;
      words += segment.wordCount;
      sourceSegmentIds.push(segment.id);
    }
    await mapBucket();
    return mergeProtectedCommitments(await this.reduceMaps(jobId, maps, instructions, provider2), protectedExcerpts);
  }
  async reduceMaps(jobId, maps, instructions, provider2) {
    const existingReduced = await db.select().from(coherenceArtifacts).where(and3(eq3(coherenceArtifacts.jobId, jobId), eq3(coherenceArtifacts.kind, "reduced-map")));
    let layer = maps;
    while (layer.length > 1) {
      if ((await this.requireJob(jobId)).cancelRequested) throw new Error("Job cancelled by request.");
      const next = [];
      const groups = packByCharacters(layer, MAX_REQUEST_CHARS - 1e3);
      if (groups.length === layer.length) throw new Error("Map outputs could not be reduced within the request budget.");
      for (const group of groups) {
        const inputKey = hash(group.join("\n---\n"));
        const cached = existingReduced.find((artifact) => artifact.inputKey === inputKey);
        const map = cached?.content ?? await this.callProvider(jobId, provider2, "Merge maps faithfully into a compact map under 700 words.", `${ANTI_SYCOPHANCY_CLAUSES}
${group.join("\n---\n")}`, 1e3);
        next.push(map);
        if (!cached) {
          const [created] = await this.fencedMutation(
            jobId,
            (tx) => tx.insert(coherenceArtifacts).values({ jobId, kind: "reduced-map", inputKey, content: map, checksum: hash(map), data: { inputs: group.length } }).onConflictDoNothing().returning()
          );
          if (created) existingReduced.push(created);
        }
      }
      layer = next;
    }
    return this.extractSkeleton(layer[0], instructions, provider2, jobId);
  }
  fallbackSkeleton(text2, instructions) {
    const clean = (value) => value.replace(/^[-*#\s]+/, "").replace(/\*\*/g, "").trim();
    const lines = text2.split(/\r?\n/).map(clean).filter(Boolean);
    const asserts = [], rejects = [], assumes = [];
    const keyTerms = [];
    let section = "";
    for (const line of lines) {
      const heading = line.toLowerCase().replace(/:$/, "");
      if (["claims", "terms", "rejects", "conflicts", "observations"].includes(heading)) {
        section = heading;
        continue;
      }
      if (section === "rejects") rejects.push(line);
      else if (section === "terms") {
        const match = line.match(/^([^:]{2,80}):\s+(.{3,500})$/);
        if (match) keyTerms.push({ term: clean(match[1]), definition: clean(match[2]) });
      } else if (section === "claims" || section === "observations") asserts.push(line);
      else if (section === "conflicts") assumes.push(`CONFLICT_FLAG: ${line}`);
    }
    if (!asserts.length) asserts.push(...lines.filter((line) => !/^(terms?|rejects?|claims?|conflicts?|observations?):?$/i.test(line)).slice(0, 40));
    return {
      thesis: asserts[0] || clean(instructions) || "The source requires evidence-led synthesis.",
      outline: asserts.slice(0, 20),
      keyTerms: keyTerms.slice(0, 30),
      commitmentLedger: { asserts: asserts.slice(0, 40), rejects: rejects.slice(0, 25), assumes: assumes.slice(0, 25) },
      entities: [],
      audienceParams: "Preserve source meaning and provenance.",
      rigorLevel: "Explicitly distinguish assertions, rejections, assumptions, and unresolved conflicts."
    };
  }
  async auditBoundaries(jobId, memory) {
    const job = await this.requireJob(jobId);
    const artifacts = await db.select().from(coherenceArtifacts).where(and3(eq3(coherenceArtifacts.jobId, jobId), eq3(coherenceArtifacts.kind, "unit-output"))).orderBy(asc3(coherenceArtifacts.createdAt));
    const alerts = [];
    for (let i = 0; i < artifacts.length - 1; i += 8) {
      if ((await this.requireJob(jobId)).cancelRequested) throw new Error("Job cancelled by request.");
      const windowArtifacts = artifacts.slice(i, i + 9);
      const window = windowArtifacts.map((artifact, index2) => {
        const text2 = artifact.content;
        return `UNIT ${i + index2 + 1} END/START:
${text2.slice(0, 300)}
...
${text2.slice(-300)}`;
      }).join("\n\n---\n\n");
      const batchInputKey = hash(windowArtifacts.map((artifact) => artifact.checksum).join("\0"));
      let [batchArtifact] = await db.select().from(coherenceArtifacts).where(and3(eq3(coherenceArtifacts.jobId, jobId), eq3(coherenceArtifacts.kind, "boundary-audit-batch"), eq3(coherenceArtifacts.inputKey, batchInputKey)));
      if (!batchArtifact) {
        const boundaries = windowArtifacts.slice(0, -1).map((_, index2) => i + index2 + 1);
        const prompt = `${ANTI_SYCOPHANCY_CLAUSES}

${await memory.buildTieredPromptContext(jobId, job.operation)}

Audit every adjacent boundary listed here for drift, contradiction, duplicate transitions, dropped REJECTS, and unsupported claims. Return ONLY a JSON array with exactly one object per boundary: [{"afterUnit": ${boundaries[0]}, "directive": "NO_REPAIR or a precise repair directive"}]. Boundaries: ${boundaries.join(", ")}.
${window}`;
        if (prompt.length > MAX_REQUEST_CHARS) throw new Error("A boundary audit exceeded its explicit request budget.");
        const auditBatch = await this.callProvider(jobId, job.provider, "Be a strict cross-chunk coherence auditor. Return the requested JSON array only.", prompt, 1500);
        [batchArtifact] = await this.fencedMutation(
          jobId,
          (tx) => tx.insert(coherenceArtifacts).values({
            jobId,
            kind: "boundary-audit-batch",
            inputKey: batchInputKey,
            content: auditBatch,
            checksum: hash(auditBatch),
            data: { boundaries }
          }).onConflictDoNothing().returning()
        );
        if (!batchArtifact) {
          [batchArtifact] = await db.select().from(coherenceArtifacts).where(and3(eq3(coherenceArtifacts.jobId, jobId), eq3(coherenceArtifacts.kind, "boundary-audit-batch"), eq3(coherenceArtifacts.inputKey, batchInputKey)));
        }
      }
      if (!batchArtifact) throw new Error("Boundary audit batch was not checkpointed.");
      const parsed = parseBoundaryDirectives(batchArtifact.content);
      for (let pairOffset = 0; pairOffset < windowArtifacts.length - 1; pairOffset++) {
        const afterUnit = i + pairOffset + 1;
        const pairInputKey = hash(`${windowArtifacts[pairOffset].checksum}\0${windowArtifacts[pairOffset + 1].checksum}`);
        let [auditArtifact] = await db.select().from(coherenceArtifacts).where(and3(eq3(coherenceArtifacts.jobId, jobId), eq3(coherenceArtifacts.kind, "boundary-audit"), eq3(coherenceArtifacts.inputKey, pairInputKey)));
        const directive = parsed.find((item) => item.afterUnit === afterUnit)?.directive ?? (/\bNO_REPAIR\b/i.test(batchArtifact.content) ? "NO_REPAIR" : `REPAIR REQUIRED: ${batchArtifact.content}`);
        if (!auditArtifact) {
          [auditArtifact] = await this.fencedMutation(
            jobId,
            (tx) => tx.insert(coherenceArtifacts).values({
              jobId,
              kind: "boundary-audit",
              inputKey: pairInputKey,
              content: directive,
              checksum: hash(directive),
              data: { afterUnit, leftArtifactId: windowArtifacts[pairOffset].id, rightArtifactId: windowArtifacts[pairOffset + 1].id, memoryApplied: false }
            }).onConflictDoNothing().returning()
          );
        }
        if (!auditArtifact) continue;
        if (/\bNO_REPAIR\b/i.test(auditArtifact.content)) continue;
        alerts.push(`Boundary after unit ${afterUnit} produced repair directives.`);
        if (!auditArtifact.data.memoryApplied) {
          await memory.updateLiveTier(jobId, job.operation, { conflict_flag: [auditArtifact.content] });
          await this.fencedMutation(
            jobId,
            (tx) => tx.update(coherenceArtifacts).set({ data: { ...auditArtifact.data, memoryApplied: true } }).where(eq3(coherenceArtifacts.id, auditArtifact.id))
          );
        }
        if (job.operation === "rewrite") {
          const left = windowArtifacts[pairOffset].content;
          const right = windowArtifacts[pairOffset + 1].content;
          const exactBoundary = `UNIT ${afterUnit} END:
${left.slice(-1800)}

UNIT ${afterUnit + 1} START:
${right.slice(0, 1800)}`;
          const repairInputKey = hash(`${auditArtifact.content}\0${exactBoundary}`);
          const [existingRepair] = await db.select().from(coherenceArtifacts).where(and3(eq3(coherenceArtifacts.jobId, jobId), eq3(coherenceArtifacts.kind, "boundary-repair"), eq3(coherenceArtifacts.inputKey, repairInputKey)));
          if (!existingRepair) {
            const repairPrompt = `${ANTI_SYCOPHANCY_CLAUSES}

AUDIT DIRECTIVE:
${auditArtifact.content}

EXACT ADJACENT BOUNDARY:
${exactBoundary}

Write only a concise connective repair passage (maximum 180 words) that applies this directive and can be inserted exactly after unit ${afterUnit}. Do not invent facts, delete conflict, or repeat these instructions.`;
            if (repairPrompt.length > MAX_REQUEST_CHARS) throw new Error("A rewrite repair request exceeded its explicit budget.");
            const repair = await this.callProvider(jobId, job.provider, "Repair this rewrite boundary without inventing facts or deleting conflict.", repairPrompt, 320);
            if (!repair.trim()) throw new Error("A required rewrite boundary repair returned no content; the job was not finalized.");
            await this.fencedMutation(
              jobId,
              (tx) => tx.insert(coherenceArtifacts).values({
                jobId,
                kind: "boundary-repair",
                inputKey: repairInputKey,
                content: repair,
                checksum: hash(repair),
                data: { insertAfterUnit: afterUnit, auditArtifactId: auditArtifact.id }
              }).onConflictDoNothing()
            );
          }
        }
      }
    }
    if (alerts.length) {
      const latest = await this.requireJob(jobId);
      await this.fencedJobUpdate(jobId, { progress: { ...latest.progress, driftAlerts: alerts }, updatedAt: /* @__PURE__ */ new Date() });
    }
  }
  async requireJob(id) {
    const userId = optionalUserId();
    const predicate = userId ? and3(eq3(coherenceJobs.id, id), eq3(coherenceJobs.userId, userId)) : eq3(coherenceJobs.id, id);
    const [job] = await db.select().from(coherenceJobs).where(predicate);
    if (!job) throw new Error(`Coherence job ${id} was not found.`);
    return job;
  }
  async finishWithArtifact(jobId, artifactId, unitId) {
    if (unitId) {
      await this.fencedMutation(
        jobId,
        (tx) => tx.update(coherenceJobUnits).set({ status: "complete", outputArtifactId: artifactId, updatedAt: /* @__PURE__ */ new Date() }).where(eq3(coherenceJobUnits.id, unitId))
      );
    }
    const latest = await this.requireJob(jobId);
    await this.fencedJobUpdate(jobId, {
      status: "complete",
      finalArtifactId: artifactId,
      progress: { ...latest.progress, completed: latest.progress.total, phase: "complete" },
      updatedAt: /* @__PURE__ */ new Date()
    });
  }
  async ensureDocumentSegments(documentId, providedText = "") {
    const userId = optionalUserId();
    const [document] = await db.select({
      content: documents.content,
      chunkCount: documents.chunkCount
    }).from(documents).where(userId ? and3(eq3(documents.id, documentId), eq3(documents.userId, userId)) : eq3(documents.id, documentId));
    if (!document) throw new Error(`Document ${documentId} was not found.`);
    const source = providedText || document.content;
    if (!source.trim()) throw new Error(`Document ${documentId} has no durable source text.`);
    const existing = await db.select().from(documentSegments).where(eq3(documentSegments.documentId, documentId)).orderBy(asc3(documentSegments.segmentIndex));
    const expectedCount = Math.max(1, document.chunkCount ?? 1);
    const complete = existing.length === expectedCount && existing.every((segment, index2) => segment.segmentIndex === index2 && segment.startOffset === (index2 === 0 ? 0 : existing[index2 - 1].endOffset) && segment.endOffset <= source.length && segment.text === source.slice(segment.startOffset, segment.endOffset) && segment.checksum === hash(segment.text)) && existing[existing.length - 1]?.endOffset === source.length;
    if (complete) return existing;
    const drafts = chunkDocument(source);
    await db.transaction(async (tx) => {
      await tx.delete(documentSegments).where(eq3(documentSegments.documentId, documentId));
      for (let offset = 0; offset < drafts.length; offset += 250) {
        await tx.insert(documentSegments).values(drafts.slice(offset, offset + 250).map((segment) => ({ ...segment, documentId })));
      }
      await tx.update(documents).set({
        totalWords: drafts.reduce((sum, segment) => sum + segment.wordCount, 0),
        isChunked: drafts.length > 1,
        chunkCount: Math.max(1, drafts.length)
      }).where(eq3(documents.id, documentId));
    });
    return db.select().from(documentSegments).where(eq3(documentSegments.documentId, documentId)).orderBy(asc3(documentSegments.segmentIndex));
  }
  async ensureCompositeSegments(documentIds) {
    const uniqueIds = Array.from(new Set(documentIds));
    if (uniqueIds.length < 2) throw new Error("Select at least two documents.");
    for (const documentId of uniqueIds) await this.ensureDocumentSegments(documentId);
    return db.select().from(documentSegments).where(inArray(documentSegments.documentId, uniqueIds)).orderBy(asc3(documentSegments.documentId), asc3(documentSegments.segmentIndex));
  }
  leaseContext(jobId) {
    const context = runnerContext.getStore();
    if (!context || context.jobId !== jobId) throw new RunnerLeaseLostError(jobId);
    return context;
  }
  async callProvider(jobId, provider2, system, prompt, maxTokens) {
    const inputKey = hash(`${provider2}\0${maxTokens ?? 4e3}\0${system}\0${prompt}`);
    const dispatch = await this.fencedMutation(jobId, async (tx) => {
      const [checkpoint] = await tx.select().from(coherenceArtifacts).where(and3(
        eq3(coherenceArtifacts.jobId, jobId),
        eq3(coherenceArtifacts.kind, "provider-response"),
        eq3(coherenceArtifacts.inputKey, inputKey)
      ));
      if (checkpoint) return { checkpoint: checkpoint.content, shouldCall: false };
      const [job] = await tx.select({
        providerCallKey: coherenceJobs.providerCallKey
      }).from(coherenceJobs).where(eq3(coherenceJobs.id, jobId));
      if (job?.providerCallKey) throw new IndeterminateProviderCallError(jobId);
      await tx.update(coherenceJobs).set({
        providerCallKey: inputKey,
        providerCallStartedAt: /* @__PURE__ */ new Date()
      }).where(eq3(coherenceJobs.id, jobId));
      return { checkpoint: "", shouldCall: true };
    });
    if (!dispatch.shouldCall) return dispatch.checkpoint;
    const result = await this.chat(provider2, system, prompt, maxTokens);
    await this.fencedMutation(jobId, async (tx) => {
      await tx.insert(coherenceArtifacts).values({
        jobId,
        kind: "provider-response",
        inputKey,
        content: result,
        checksum: hash(result),
        data: { provider: provider2, maxTokens: maxTokens ?? 4e3 }
      }).onConflictDoNothing();
      await tx.update(coherenceJobs).set({
        providerCallKey: null,
        providerCallStartedAt: null
      }).where(and3(
        eq3(coherenceJobs.id, jobId),
        eq3(coherenceJobs.providerCallKey, inputKey)
      ));
    });
    return result;
  }
  async assertActiveLease(jobId) {
    const { runnerToken } = this.leaseContext(jobId);
    const [active] = await db.select({ id: coherenceJobs.id }).from(coherenceJobs).where(and3(
      eq3(coherenceJobs.id, jobId),
      eq3(coherenceJobs.runnerToken, runnerToken),
      gt(coherenceJobs.runnerLeaseExpiresAt, /* @__PURE__ */ new Date())
    ));
    if (!active) throw new RunnerLeaseLostError(jobId);
  }
  async fencedMutation(jobId, mutation) {
    const { runnerToken } = this.leaseContext(jobId);
    return db.transaction(async (tx) => {
      const now = /* @__PURE__ */ new Date();
      const [active] = await tx.update(coherenceJobs).set({
        runnerHeartbeatAt: now,
        runnerLeaseExpiresAt: new Date(now.getTime() + RUNNER_LEASE_MS),
        updatedAt: now
      }).where(and3(
        eq3(coherenceJobs.id, jobId),
        eq3(coherenceJobs.runnerToken, runnerToken),
        gt(coherenceJobs.runnerLeaseExpiresAt, now)
      )).returning({ id: coherenceJobs.id });
      if (!active) throw new RunnerLeaseLostError(jobId);
      return mutation(tx);
    });
  }
  async renewLease(jobId, runnerToken) {
    const now = /* @__PURE__ */ new Date();
    await db.update(coherenceJobs).set({
      runnerHeartbeatAt: now,
      runnerLeaseExpiresAt: new Date(now.getTime() + RUNNER_LEASE_MS),
      updatedAt: now
    }).where(and3(
      eq3(coherenceJobs.id, jobId),
      eq3(coherenceJobs.runnerToken, runnerToken),
      gt(coherenceJobs.runnerLeaseExpiresAt, now)
    ));
  }
  async fencedJobUpdate(jobId, values) {
    const { runnerToken } = this.leaseContext(jobId);
    return this.fencedJobUpdateForToken(jobId, runnerToken, values);
  }
  async fencedJobUpdateForToken(jobId, runnerToken, values) {
    const [updated] = await db.update(coherenceJobs).set(values).where(and3(
      eq3(coherenceJobs.id, jobId),
      eq3(coherenceJobs.runnerToken, runnerToken),
      gt(coherenceJobs.runnerLeaseExpiresAt, /* @__PURE__ */ new Date())
    )).returning({ id: coherenceJobs.id });
    if (!updated) throw new RunnerLeaseLostError(jobId);
  }
};
async function recoverPendingJobs() {
  const jobs = await releaseRecoverableJobs();
  for (const job of jobs) if (!job.cancelRequested) void new CoherenceEngine(job.provider).run(job.id);
  return jobs.length;
}
async function releaseRecoverableJobs(now = /* @__PURE__ */ new Date()) {
  const jobs = await db.select().from(coherenceJobs).where(and3(
    inArray(coherenceJobs.status, ["planned", "skeleton", "processing", "synthesizing"]),
    or(isNull2(coherenceJobs.runnerToken), lt(coherenceJobs.runnerLeaseExpiresAt, now))
  ));
  if (jobs.length) {
    await db.update(coherenceJobs).set({
      runnerToken: null,
      runnerLeaseExpiresAt: null,
      runnerHeartbeatAt: null
    }).where(and3(
      inArray(coherenceJobs.id, jobs.map((job) => job.id)),
      or(isNull2(coherenceJobs.runnerToken), lt(coherenceJobs.runnerLeaseExpiresAt, now))
    ));
  }
  return jobs;
}
var RUNNER_LEASE_MS = 5 * 6e4;
var IndeterminateProviderCallError = class extends Error {
  constructor(jobId) {
    super(`A provider request for coherence job ${jobId} may still be in flight. Automatic recovery stopped to avoid duplicate work; retry the failed job explicitly.`);
    this.name = "IndeterminateProviderCallError";
  }
};
var runnerContext = new AsyncLocalStorage2();
var RunnerLeaseLostError = class extends Error {
  constructor(jobId) {
    super(`Runner lease for coherence job ${jobId} is no longer active.`);
    this.name = "RunnerLeaseLostError";
  }
};
var RUNNER_HEARTBEAT_MS = 1e4;

// server/coherenceRoutes.ts
init_storage();
var provider = z2.enum(["openai", "anthropic", "deepseek", "perplexity", "grok"]).default("openai");
var startSchema = z2.object({ documentId: z2.number().int().positive(), operation: operationSchema, instructions: z2.string().max(1e5).optional().default(""), provider });
var idSchema = z2.string().uuid();
var engineFor = (name) => new CoherenceEngine(name);
async function documentText(documentId) {
  const document = await storage.getDocument(documentId);
  if (!document) throw new Error("Document not found.");
  const segments = await db.select({ id: documentSegments.id }).from(documentSegments).where(eq4(documentSegments.documentId, documentId));
  if (segments.length) return "";
  if (!document.content.trim()) throw new Error("Document has no extractable text.");
  return document.content;
}
function fail(res, error) {
  res.status(400).json({ error: error instanceof Error ? error.message : "Invalid coherence request." });
}
function registerCoherenceRoutes(app2) {
  const frontend = z2.object({ operation: z2.string(), scope: z2.union([z2.object({ type: z2.literal("whole") }), z2.object({ type: z2.literal("range"), fromSegment: z2.number().int().positive(), toSegment: z2.number().int().positive() })]).default({ type: "whole" }), instruction: z2.string().max(1e5).optional().default(""), provider });
  const translate = (value) => operationSchema.parse(value === "document-chat" ? "chat" : value === "tractatus-tree" ? "tractatus" : value);
  const scopeFor = (scope) => scope.type === "range" ? scope.toSegment < scope.fromSegment ? (() => {
    throw new Error("Range end must be at or after range start.");
  })() : { fromSegment: scope.fromSegment, toSegment: scope.toSegment } : void 0;
  const composite = z2.object({
    documentIds: z2.array(z2.number().int().positive()).min(2).max(4),
    operation: z2.string().default("synthesize"),
    instruction: z2.string().max(1e5).optional().default(""),
    provider
  });
  app2.post("/api/coherence/compare/plan", async (req, res) => {
    try {
      const body = composite.parse(req.body);
      res.json(await engineFor(body.provider).planComposite(body.documentIds));
    } catch (e) {
      fail(res, e);
    }
  });
  app2.post("/api/coherence/compare", async (req, res) => {
    try {
      const body = composite.parse(req.body);
      const job = await engineFor(body.provider).startComposite(body.documentIds, translate(body.operation), body.instruction, body.provider);
      res.status(202).json(await engineFor(body.provider).status(job.id));
    } catch (e) {
      fail(res, e);
    }
  });
  app2.post("/api/documents/:documentId/coherence/plan", async (req, res) => {
    try {
      const documentId = z2.coerce.number().int().positive().parse(req.params.documentId), body = frontend.parse(req.body);
      const { drafts: _internalDrafts, ...answer } = await new CoherenceEngine().plan(documentId, await documentText(documentId), scopeFor(body.scope));
      res.json(answer);
    } catch (e) {
      fail(res, e);
    }
  });
  app2.post("/api/documents/:documentId/coherence", async (req, res) => {
    try {
      const documentId = z2.coerce.number().int().positive().parse(req.params.documentId), body = frontend.parse(req.body), operation = translate(body.operation);
      const job = await engineFor(body.provider).start(documentId, await documentText(documentId), operation, body.instruction, body.provider, scopeFor(body.scope));
      res.status(202).json(await engineFor(body.provider).status(job.id));
    } catch (e) {
      fail(res, e);
    }
  });
  app2.post("/api/coherence/plan", async (req, res) => {
    try {
      const body = startSchema.pick({ documentId: true }).parse(req.body);
      const text2 = await documentText(body.documentId);
      const { drafts: _internalDrafts, ...answer } = await new CoherenceEngine().plan(body.documentId, text2);
      res.json(answer);
    } catch (e) {
      fail(res, e);
    }
  });
  app2.post("/api/coherence/start", async (req, res) => {
    try {
      const body = startSchema.parse(req.body);
      const text2 = await documentText(body.documentId);
      const job = await engineFor(body.provider).start(body.documentId, text2, body.operation, body.instructions, body.provider);
      res.status(202).json(job);
    } catch (e) {
      fail(res, e);
    }
  });
  app2.post("/api/documents/:documentId/query", convenience("query"));
  app2.post("/api/documents/:documentId/tractatus", convenience("tractatus"));
  app2.get("/api/coherence/:jobId/status", async (req, res) => {
    try {
      res.json(await new CoherenceEngine().status(idSchema.parse(req.params.jobId)));
    } catch (e) {
      fail(res, e);
    }
  });
  app2.get("/api/coherence/jobs/:jobId", async (req, res) => {
    try {
      res.json(await new CoherenceEngine().status(idSchema.parse(req.params.jobId)));
    } catch (e) {
      fail(res, e);
    }
  });
  app2.get("/api/coherence/:jobId/events", async (req, res) => {
    try {
      const id = idSchema.parse(req.params.jobId);
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
      const send = async () => res.write(`event: status
data: ${JSON.stringify(await new CoherenceEngine().status(id))}

`);
      await send();
      const timer = setInterval(() => void send(), 1500);
      req.on("close", () => clearInterval(timer));
    } catch (e) {
      if (!res.headersSent) fail(res, e);
      else res.end();
    }
  });
  app2.post("/api/coherence/:jobId/cancel", async (req, res) => {
    try {
      const id = idSchema.parse(req.params.jobId);
      await new CoherenceEngine().cancel(id);
      res.status(202).json({ jobId: id, status: "cancelling" });
    } catch (e) {
      fail(res, e);
    }
  });
  app2.post("/api/coherence/jobs/:jobId/cancel", async (req, res) => {
    try {
      const id = idSchema.parse(req.params.jobId);
      await new CoherenceEngine().cancel(id);
      res.json(await new CoherenceEngine().status(id));
    } catch (e) {
      fail(res, e);
    }
  });
  app2.post("/api/coherence/:jobId/resume", async (req, res) => {
    try {
      const id = idSchema.parse(req.params.jobId);
      await new CoherenceEngine().resume(id);
      res.status(202).json({ jobId: id, status: "planned" });
    } catch (e) {
      fail(res, e);
    }
  });
  app2.post("/api/coherence/jobs/:jobId/resume", async (req, res) => {
    try {
      const id = idSchema.parse(req.params.jobId);
      await new CoherenceEngine().resume(id);
      res.json(await new CoherenceEngine().status(id));
    } catch (e) {
      fail(res, e);
    }
  });
  app2.post("/api/coherence/:jobId/audit", async (req, res) => {
    try {
      const id = idSchema.parse(req.params.jobId);
      const body = z2.object({ text: z2.string().min(1).max(1e6) }).parse(req.body);
      res.json(await new CoherenceEngine().audit(id, body.text));
    } catch (e) {
      fail(res, e);
    }
  });
  app2.get("/api/coherence/jobs/:jobId/tractatus", async (req, res) => {
    try {
      const id = idSchema.parse(req.params.jobId);
      await new CoherenceEngine().status(id);
      res.json(await db.select().from(tractatusTiers).where(eq4(tractatusTiers.jobId, id)).orderBy(asc4(tractatusTiers.tier)));
    } catch (e) {
      fail(res, e);
    }
  });
  app2.get("/api/coherence/jobs/:jobId/tractatus/archives", async (req, res) => {
    try {
      const id = idSchema.parse(req.params.jobId);
      await new CoherenceEngine().status(id);
      res.json(await db.select().from(tractatusArchives).where(eq4(tractatusArchives.jobId, id)).orderBy(asc4(tractatusArchives.createdAt)));
    } catch (e) {
      fail(res, e);
    }
  });
  app2.get("/api/coherence/jobs/:jobId/artifacts", async (req, res) => {
    try {
      const id = idSchema.parse(req.params.jobId);
      await new CoherenceEngine().status(id);
      const limit = z2.coerce.number().int().min(1).max(250).catch(100).parse(req.query.limit);
      res.json(await db.select().from(coherenceArtifacts).where(eq4(coherenceArtifacts.jobId, id)).orderBy(asc4(coherenceArtifacts.createdAt)).limit(limit));
    } catch (e) {
      fail(res, e);
    }
  });
}
function convenience(operation) {
  return async (req, res) => {
    try {
      const documentId = z2.coerce.number().int().positive().parse(req.params.documentId);
      const body = z2.object({ instructions: z2.string().max(1e5).optional().default(""), provider }).parse(req.body);
      const job = await engineFor(body.provider).start(documentId, await documentText(documentId), operation, body.instructions, body.provider);
      res.status(202).json(job);
    } catch (e) {
      fail(res, e);
    }
  };
}

// server/routes.ts
function removeMarkupSymbols(text2) {
  let cleaned = text2.replace(/\*\*/g, "").replace(/\*/g, "").replace(/#{1,6}\s?/g, "").replace(/`{1,3}/g, "").replace(/^\s*[-\*\+]\s+/gm, "").replace(/^\s*\d+\.\s+/gm, "").replace(/\[([^\]]+)\]\([^\)]+\)/g, "$1").replace(/^\s*>\s?/gm, "").replace(/\|/g, " ").replace(/---+/g, "").replace(/\n{3,}/g, "\n\n").trim();
  cleaned = cleaned.replace(/\(.*continues.*\)$/gi, "").replace(/\(.*debate.*continues.*\)$/gi, "").replace(/\(.*reader.*to.*weigh.*\)$/gi, "").replace(/\(.*leaving.*reader.*\)$/gi, "").replace(/\(.*end.*of.*rewrite.*\)$/gi, "").replace(/\(.*note:.*\)$/gi, "").replace(/\(.*commentary.*\)$/gi, "").replace(/\(.*analysis.*\)$/gi, "").replace(/\s*\.\s*\)$/g, ".").trim();
  return cleaned;
}
var upload = multer({
  dest: "uploads/",
  limits: {
    fileSize: 250 * 1024 * 1024,
    fieldSize: 250 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain"
    ];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Unsupported file type. Please upload PDF, DOCX, or TXT files."));
    }
  }
});
async function registerRoutes(app2) {
  const downloadsDir = path.join(process.cwd(), "downloads");
  await fs2.mkdir(downloadsDir, { recursive: true }).catch(() => {
  });
  const podcastFiles = /* @__PURE__ */ new Map();
  registerCoherenceRoutes(app2);
  void recoverPendingJobs().catch((error) => {
    console.error("Coherence job recovery failed:", error);
  });
  app2.post("/api/diagnostics/run", async (req, res) => {
    try {
      const { runFullDiagnostic: runFullDiagnostic2 } = await Promise.resolve().then(() => (init_diagnosticsService(), diagnosticsService_exports));
      const report = await runFullDiagnostic2("http://127.0.0.1:5000", req.headers.cookie);
      res.json(report);
    } catch (err) {
      console.error("Diagnostic run error:", err);
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });
  app2.get("/api/question-sets", async (_req, res) => {
    try {
      res.json(await storage.getPublicQuestionSets());
    } catch (error) {
      console.error("List question sets error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to load question sets"
      });
    }
  });
  app2.post("/api/question-sets", async (req, res) => {
    try {
      const { name, questions, answerLength, depthLevel, sophisticationLevel } = req.body;
      if (!name || !questions || !Array.isArray(questions) || questions.length === 0) {
        return res.status(400).json({ error: "Name and questions are required" });
      }
      const questionSet = await storage.createQuestionSet({
        name,
        questions,
        answerLength: answerLength || "medium",
        depthLevel: depthLevel || "moderate",
        sophisticationLevel: sophisticationLevel || "general"
      });
      res.json(questionSet);
    } catch (error) {
      console.error("Create question set error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to create question set"
      });
    }
  });
  app2.put("/api/question-sets/:id", async (req, res) => {
    try {
      const setId = parseInt(req.params.id);
      const existingSet = await storage.getQuestionSet(setId);
      if (!existingSet) {
        return res.status(404).json({ error: "Question set not found" });
      }
      const { name, questions, answerLength, depthLevel, sophisticationLevel } = req.body;
      const updatedSet = await storage.updateQuestionSet(setId, {
        name: name || existingSet.name,
        questions: questions || existingSet.questions,
        answerLength: answerLength || existingSet.answerLength,
        depthLevel: depthLevel || existingSet.depthLevel,
        sophisticationLevel: sophisticationLevel || existingSet.sophisticationLevel
      });
      res.json(updatedSet);
    } catch (error) {
      console.error("Update question set error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to update question set"
      });
    }
  });
  app2.delete("/api/question-sets/:id", async (req, res) => {
    try {
      const setId = parseInt(req.params.id);
      const existingSet = await storage.getQuestionSet(setId);
      if (!existingSet) {
        return res.status(404).json({ error: "Question set not found" });
      }
      await storage.deleteQuestionSet(setId);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete question set error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to delete question set"
      });
    }
  });
  app2.post("/api/question-sets/generate", async (req, res) => {
    try {
      const { questions, documentContent, provider: provider2, answerLength, depthLevel, sophisticationLevel } = req.body;
      if (!questions || !Array.isArray(questions) || questions.length === 0) {
        return res.status(400).json({ error: "Questions are required" });
      }
      if (!documentContent) {
        return res.status(400).json({ error: "Document content is required" });
      }
      let lengthInstruction = "";
      switch (answerLength) {
        case "brief":
          lengthInstruction = "Provide brief answers of 1-2 sentences.";
          break;
        case "detailed":
          lengthInstruction = "Provide detailed, thorough answers with multiple paragraphs.";
          break;
        default:
          lengthInstruction = "Provide moderate-length answers of 1-2 paragraphs.";
      }
      let depthInstruction = "";
      switch (depthLevel) {
        case "surface":
          depthInstruction = "Keep analysis at a surface level, covering main points.";
          break;
        case "deep":
          depthInstruction = "Provide deep, thorough analysis exploring nuances and implications.";
          break;
        default:
          depthInstruction = "Provide balanced analysis with appropriate depth.";
      }
      let sophisticationInstruction = "";
      switch (sophisticationLevel) {
        case "academic":
          sophisticationInstruction = "Use academic language and scholarly conventions.";
          break;
        case "expert":
          sophisticationInstruction = "Use expert-level language assuming deep subject knowledge.";
          break;
        default:
          sophisticationInstruction = "Use clear, accessible language for a general audience.";
      }
      const formatInstructions = `${lengthInstruction} ${depthInstruction} ${sophisticationInstruction}`;
      const answers = [];
      for (const question of questions) {
        const systemPrompt = `You are an expert analyst. Answer the following question about the provided text. ${formatInstructions}`;
        const userPrompt = `Text to analyze:

${documentContent.substring(0, 5e4)}

Question: ${question}`;
        let answer = "";
        try {
          switch (provider2) {
            case "anthropic":
              answer = await chat2(systemPrompt, userPrompt);
              break;
            case "deepseek":
              answer = await chat3(systemPrompt, userPrompt);
              break;
            case "perplexity":
              answer = await chat4(systemPrompt, userPrompt);
              break;
            case "grok":
              answer = await chat5(systemPrompt, userPrompt);
              break;
            case "venice":
              answer = await chat6(systemPrompt, userPrompt);
              break;
            default:
              answer = await chat(systemPrompt, userPrompt);
          }
        } catch (error) {
          console.error(`Error generating answer for question: ${question}`, error);
          answer = "Failed to generate answer for this question.";
        }
        answers.push({ question, answer });
      }
      res.json({ answers });
    } catch (error) {
      console.error("Generate question set answers error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to generate answers"
      });
    }
  });
  app2.post("/api/question-sets/generate-stream", async (req, res) => {
    const { questions, documentContent, provider: provider2, answerLength, depthLevel, sophisticationLevel } = req.body;
    if (!questions || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: "Questions are required" });
    }
    if (!documentContent) {
      return res.status(400).json({ error: "Document content is required" });
    }
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();
    let lengthInstruction = "";
    switch (answerLength) {
      case "brief":
        lengthInstruction = "Provide brief answers of 1-2 sentences.";
        break;
      case "detailed":
        lengthInstruction = "Provide detailed, thorough answers with multiple paragraphs.";
        break;
      default:
        lengthInstruction = "Provide moderate-length answers of 1-2 paragraphs.";
    }
    let depthInstruction = "";
    switch (depthLevel) {
      case "surface":
        depthInstruction = "Keep analysis at a surface level, covering main points.";
        break;
      case "deep":
        depthInstruction = "Provide deep, thorough analysis exploring nuances and implications.";
        break;
      default:
        depthInstruction = "Provide balanced analysis with appropriate depth.";
    }
    let sophisticationInstruction = "";
    switch (sophisticationLevel) {
      case "academic":
        sophisticationInstruction = "Use academic language and scholarly conventions.";
        break;
      case "expert":
        sophisticationInstruction = "Use expert-level language assuming deep subject knowledge.";
        break;
      default:
        sophisticationInstruction = "Use clear, accessible language for a general audience.";
    }
    const formatInstructions = `${lengthInstruction} ${depthInstruction} ${sophisticationInstruction}`;
    res.write(`data: ${JSON.stringify({ type: "start", total: questions.length })}

`);
    let totalWords = 0;
    for (let i = 0; i < questions.length; i++) {
      const question = questions[i];
      res.write(`data: ${JSON.stringify({ type: "progress", current: i + 1, total: questions.length, question })}

`);
      const systemPrompt = `You are an expert analyst. Answer the following question about the provided text. ${formatInstructions}`;
      const userPrompt = `Text to analyze:

${documentContent.substring(0, 5e4)}

Question: ${question}`;
      let answer = "";
      try {
        switch (provider2) {
          case "anthropic":
            answer = await chat2(systemPrompt, userPrompt);
            break;
          case "deepseek":
            answer = await chat3(systemPrompt, userPrompt);
            break;
          case "perplexity":
            answer = await chat4(systemPrompt, userPrompt);
            break;
          case "grok":
            answer = await chat5(systemPrompt, userPrompt);
            break;
          case "venice":
            answer = await chat6(systemPrompt, userPrompt);
            break;
          default:
            answer = await chat(systemPrompt, userPrompt);
        }
      } catch (error) {
        console.error(`Error generating answer for question: ${question}`, error);
        answer = "Failed to generate answer for this question.";
      }
      totalWords += answer.split(/\s+/).length;
      res.write(`data: ${JSON.stringify({ type: "answer", index: i, question, answer })}

`);
      if (i < questions.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    res.write(`data: ${JSON.stringify({ type: "complete", totalWords })}

`);
    res.end();
  });
  app2.post("/api/documents/create-from-text", async (req, res) => {
    try {
      const { title, content } = req.body;
      if (!title || !content) {
        return res.status(400).json({ error: "Title and content are required" });
      }
      const processedContent = processMathNotation(content);
      const totalWords = processedContent.split(/\s+/).filter((word) => word.length > 0).length;
      const documentData = {
        originalName: title,
        filename: `text_input_${Date.now()}.txt`,
        content: processedContent,
        fileType: "text/plain",
        fileSize: content.length,
        totalWords
      };
      const validatedDocument = insertDocumentSchema.parse(documentData);
      const document = await storage.createDocument(validatedDocument);
      res.json(document);
    } catch (error) {
      console.error("Create document error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to create document"
      });
    }
  });
  app2.post("/api/upload", upload.single("file"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }
      const { originalname, filename, mimetype, size, path: filePath } = req.file;
      let extractedText = "";
      try {
        extractedText = await extractTextFromDocument(filePath, mimetype);
        if (!extractedText || extractedText.trim().length < 10) {
          throw new Error("No readable text could be extracted from this document");
        }
        console.log("Document processing successful, extracted text length:", extractedText.length);
      } catch (extractionError) {
        console.error("Document extraction error:", extractionError);
        if (mimetype === "application/pdf") {
          throw new Error("This PDF file could not be processed. It may be corrupted, password-protected, or use an unsupported format. Please try a different PDF or convert it to Word/text format.");
        }
        throw new Error(`Failed to process ${originalname}: ${extractionError instanceof Error ? extractionError.message : "Unknown error"}`);
      }
      extractedText = processMathNotation(extractedText);
      const documentData = {
        filename,
        originalName: originalname,
        fileType: mimetype,
        fileSize: size,
        content: extractedText,
        totalWords: extractedText.split(/\s+/).filter((word) => word.length > 0).length
      };
      const validatedData = insertDocumentSchema.parse(documentData);
      const document = await storage.createDocument(validatedData);
      await storage.createChatSession({ documentId: document.id });
      await fs2.unlink(filePath);
      res.json({
        id: document.id,
        originalName: document.originalName,
        fileType: document.fileType,
        fileSize: document.fileSize,
        content: document.content,
        totalWords: document.totalWords,
        chunkCount: document.chunkCount,
        isChunked: document.isChunked,
        uploadedAt: document.uploadedAt
      });
    } catch (error) {
      console.error("Upload error:", error);
      if (req.file?.path) {
        try {
          await fs2.unlink(req.file.path);
        } catch (unlinkError) {
          console.error("Error cleaning up file:", unlinkError);
        }
      }
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to process document"
      });
    }
  });
  app2.get("/api/documents/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const document = await storage.getDocument(id);
      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }
      res.json(document);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to get document"
      });
    }
  });
  app2.put("/api/documents/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { content } = req.body;
      if (!content) {
        return res.status(400).json({ error: "Content is required" });
      }
      const existingDocument = await storage.getDocument(id);
      if (!existingDocument) {
        return res.status(404).json({ error: "Document not found" });
      }
      const updatedDocument = await storage.updateDocument(id, { content });
      res.json(updatedDocument);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to update document"
      });
    }
  });
  app2.get("/api/documents", async (req, res) => {
    try {
      const documents3 = await storage.getAllDocuments();
      res.json(documents3);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to get documents"
      });
    }
  });
  app2.post("/api/format-text", async (req, res) => {
    try {
      const { content, instruction } = req.body;
      if (!content || !instruction) {
        return res.status(400).json({ error: "Content and instruction are required" });
      }
      const { generateChatResponse: generateChatResponse7 } = await Promise.resolve().then(() => (init_openai(), openai_exports));
      const formatPrompt = `You are a text formatting assistant. Apply the following formatting instruction to the provided text:

Instruction: "${instruction}"

Original text:
"""
${content}
"""

Return only the formatted text without any explanations or markdown formatting. Preserve the overall structure and meaning while applying the requested formatting changes.`;
      const response = await generateChatResponse7(formatPrompt, "", []);
      res.json({ formattedContent: response.message });
    } catch (error) {
      console.error("Format text error:", error);
      res.status(500).json({ error: "Failed to format text" });
    }
  });
  app2.post("/api/rewrite-chunk", async (req, res) => {
    try {
      const { chunkText, instructions, provider: provider2 = "deepseek" } = req.body;
      if (!chunkText || !instructions) {
        return res.status(400).json({ error: "Chunk text and instructions are required" });
      }
      const rewritePrompt = `You are tasked with rewriting the following text according to the user's instructions. Follow the instructions precisely while maintaining the original meaning and important information.

User Instructions: ${instructions}

Original Text:
"""
${chunkText}
"""

Please rewrite the text according to the instructions. Return only the rewritten text without any explanations, quotation marks, or markdown formatting.`;
      let response;
      switch (provider2) {
        case "openai":
          response = await Promise.resolve().then(() => (init_openai(), openai_exports)).then((m) => m.generateChatResponse(rewritePrompt, "", []));
          break;
        case "anthropic":
          response = await Promise.resolve().then(() => (init_anthropic(), anthropic_exports)).then((m) => m.generateChatResponse(rewritePrompt, "", []));
          break;
        case "perplexity":
          response = await Promise.resolve().then(() => (init_perplexity(), perplexity_exports)).then((m) => m.generateChatResponse(rewritePrompt, "", []));
          break;
        case "grok":
        case "zhi5":
          response = await Promise.resolve().then(() => (init_grok(), grok_exports)).then((m) => m.generateChatResponse(rewritePrompt, "", []));
          break;
        case "venice":
        case "zhi6":
          response = await Promise.resolve().then(() => (init_venice(), venice_exports)).then((m) => m.generateChatResponse(rewritePrompt, "", []));
          break;
        default:
          response = await Promise.resolve().then(() => (init_deepseek(), deepseek_exports)).then((m) => m.generateChatResponse(rewritePrompt, "", []));
      }
      if (response.error) {
        throw new Error(response.error);
      }
      const cleanedText = removeMarkupSymbols(response.message);
      res.json({ rewrittenText: cleanedText });
    } catch (error) {
      console.error("Rewrite chunk error:", error);
      res.status(500).json({ error: "Failed to rewrite chunk" });
    }
  });
  app2.post("/api/export-document", async (req, res) => {
    try {
      const { content, format, title } = req.body;
      if (!content || !format) {
        return res.status(400).json({ error: "Content and format are required" });
      }
      if (format === "pdf") {
        const htmlContent = `
          <!DOCTYPE html>
          <html>
          <head>
            <title>${title || "AI Response"}</title>
            <meta charset="utf-8">
            <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css">
            <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.js"></script>
            <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/contrib/auto-render.min.js"></script>
            <style>
              @page { 
                margin: 1in; 
                size: letter;
              }
              body { 
                font-family: 'Times New Roman', serif; 
                line-height: 1.8; 
                margin: 0; 
                padding: 20px;
                color: #333;
                font-size: 12pt;
              }
              .header { 
                text-align: center; 
                font-size: 18pt; 
                font-weight: bold; 
                margin-bottom: 30px; 
                color: #1a365d;
                border-bottom: 2px solid #e2e8f0;
                padding-bottom: 15px;
              }
              .content { 
                text-align: justify; 
                line-height: 1.8;
                font-size: 11pt;
                word-wrap: break-word;
                hyphens: auto;
              }
              .math { 
                margin: 10px 0; 
              }
              .katex { 
                font-size: 1.1em; 
              }
              h1, h2, h3, h4, h5, h6 {
                color: #2d3748;
                margin-top: 20px;
                margin-bottom: 10px;
              }
              p { 
                margin-bottom: 15px; 
                text-indent: 1.5em;
                text-align: justify;
                line-height: 1.8;
              }
              ul, ol { 
                margin: 10px 0; 
                padding-left: 30px; 
              }
              li { 
                margin-bottom: 5px; 
              }
              .highlight {
                background-color: #fff3cd;
                padding: 2px 4px;
                border-radius: 3px;
              }
            </style>
          </head>
          <body>
            <div class="header">${title || "AI Response"}</div>
            <div class="content">
              ${content}
            </div>
            <script>
              document.addEventListener("DOMContentLoaded", function() {
                renderMathInElement(document.body, {
                  delimiters: [
                    {left: "$$", right: "$$", display: true},
                    {left: "$", right: "$", display: false},
                    {left: "\\\\(", right: "\\\\)", display: false},
                    {left: "\\\\[", right: "\\\\]", display: true}
                  ],
                  throwOnError: false,
                  errorColor: '#cc0000',
                  strict: false,
                  trust: false,
                  macros: {
                    "\\\\f": "#1f(#2)"
                  }
                });
              });
            </script>
          </body>
          </html>
        `;
        res.setHeader("Content-Type", "text/html");
        res.setHeader("Content-Disposition", `attachment; filename="${title || "document"}.html"`);
        res.send(htmlContent);
      } else if (format === "word") {
        const wordContent = `
          <html xmlns:o="urn:schemas-microsoft-com:office:office" 
                xmlns:w="urn:schemas-microsoft-com:office:word" 
                xmlns="http://www.w3.org/TR/REC-html40">
          <head>
            <meta charset="utf-8">
            <title>${title || "Document"}</title>
            <!--[if gte mso 9]>
            <xml>
              <w:WordDocument>
                <w:View>Print</w:View>
                <w:WrapTrailSpaces/>
                <w:ValidateAgainstSchemas/>
                <w:SaveIfXMLInvalid>false</w:SaveIfXMLInvalid>
                <w:IgnoreMixedContent>false</w:IgnoreMixedContent>
                <w:AlwaysShowPlaceholderText>false</w:AlwaysShowPlaceholderText>
                <w:DoNotPromoteQF/>
                <w:LidThemeOther>EN-US</w:LidThemeOther>
                <w:LidThemeAsian>X-NONE</w:LidThemeAsian>
                <w:LidThemeComplexScript>X-NONE</w:LidThemeComplexScript>
                <w:Compatibility>
                  <w:BreakWrappedTables/>
                  <w:SnapToGridInCell/>
                  <w:WrapTextWithPunct/>
                  <w:UseAsianBreakRules/>
                  <w:DontGrowAutofit/>
                </w:Compatibility>
                <w:BrowserLevel>MicrosoftInternetExplorer4</w:BrowserLevel>
              </w:WordDocument>
            </xml>
            <![endif]-->
            <style>
              @page { margin: 1in; }
              body { font-family: Arial, sans-serif; line-height: 1.6; }
              .title { text-align: center; font-size: 18pt; font-weight: bold; margin-bottom: 20pt; }
              .content { white-space: pre-wrap; font-size: 12pt; }
            </style>
          </head>
          <body>
            <div class="title">${title || "Document"}</div>
            <div class="content">${content}</div>
          </body>
          </html>
        `;
        res.setHeader("Content-Type", "application/vnd.ms-word");
        res.setHeader("Content-Disposition", `attachment; filename="${title || "document"}.doc"`);
        res.send(wordContent);
      } else {
        res.status(400).json({ error: "Unsupported format" });
      }
    } catch (error) {
      console.error("Export document error:", error);
      res.status(500).json({ error: "Failed to export document" });
    }
  });
  app2.post("/api/summary-thesis", async (req, res) => {
    try {
      const { selectedText } = req.body;
      if (!selectedText) {
        return res.status(400).json({ error: "Selected text is required" });
      }
      console.log(`\u{1F4CB} GENERATING SUMMARY+THESIS - Text length: ${selectedText.length} chars`);
      const summaryThesis = await generateSummaryThesis(selectedText);
      console.log(`\u2705 SUMMARY+THESIS GENERATED - Length: ${summaryThesis.length} chars`);
      res.json({ summaryThesis });
    } catch (error) {
      console.error("\u274C SUMMARY+THESIS ERROR:", error);
      res.status(500).json({ error: "Failed to generate summary and thesis" });
    }
  });
  app2.post("/api/generate-structured-diagram", async (req, res) => {
    try {
      const { selectedText } = req.body;
      if (!selectedText) {
        return res.status(400).json({ error: "Selected text is required" });
      }
      console.log(`\u{1F4CA} GENERATING STRUCTURED DIAGRAM - Text length: ${selectedText.length} chars`);
      const diagram = await generateStructuredDiagram(selectedText);
      console.log(`\u2705 STRUCTURED DIAGRAM GENERATED`);
      res.json({ diagram });
    } catch (error) {
      console.error("\u274C STRUCTURED DIAGRAM ERROR:", error);
      res.status(500).json({ error: "Failed to generate structured diagram" });
    }
  });
  app2.post("/api/generate-comparative-diagram", async (req, res) => {
    try {
      const { textA, textB, titleA, titleB } = req.body;
      if (!textA || !textB) {
        return res.status(400).json({ error: "Both document texts are required" });
      }
      console.log(`\u{1F4CA} GENERATING COMPARATIVE DIAGRAM - Document A: ${titleA}, Document B: ${titleB}`);
      const diagram = await generateComparativeDiagram(
        textA,
        textB,
        titleA || "Document A",
        titleB || "Document B"
      );
      console.log(`\u2705 COMPARATIVE DIAGRAM GENERATED`);
      res.json({ diagram });
    } catch (error) {
      console.error("\u274C COMPARATIVE DIAGRAM ERROR:", error);
      res.status(500).json({ error: "Failed to generate comparative diagram" });
    }
  });
  app2.post("/api/position-statement", async (req, res) => {
    try {
      const { selectedText } = req.body;
      if (!selectedText) {
        return res.status(400).json({ error: "Selected text is required" });
      }
      console.log(`\u{1F4CB} GENERATING POSITIONS - Text length: ${selectedText.length} chars`);
      const positionStatement = await generatePositions(selectedText);
      console.log(`\u2705 POSITIONS GENERATED - Length: ${positionStatement.length} chars`);
      res.json({ positionStatement });
    } catch (error) {
      console.error("\u274C POSITION STATEMENT ERROR:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to generate position statement"
      });
    }
  });
  app2.post("/api/position-statement-quotes", async (req, res) => {
    try {
      const { selectedText } = req.body;
      if (!selectedText) {
        return res.status(400).json({ error: "Selected text is required" });
      }
      console.log(`\u{1F4CB} GENERATING POSITIONS WITH QUOTES - Text length: ${selectedText.length} chars`);
      const positionStatementQuotes = await generatePositionsWithQuotes(selectedText);
      console.log(`\u2705 POSITIONS WITH QUOTES GENERATED - Length: ${positionStatementQuotes.length} chars`);
      res.json({ positionStatementQuotes });
    } catch (error) {
      console.error("\u274C POSITION STATEMENT WITH QUOTES ERROR:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to generate position statement with quotes"
      });
    }
  });
  app2.post("/api/dialectical-analysis", async (req, res) => {
    try {
      const { selectedText } = req.body;
      if (!selectedText) {
        return res.status(400).json({ error: "Selected text is required" });
      }
      console.log(`\u2696\uFE0F GENERATING DIALECTICAL ANALYSIS - Text length: ${selectedText.length} chars`);
      const dialecticalAnalysis = await generateDialecticalAnalysis(selectedText);
      console.log(`\u2705 DIALECTICAL ANALYSIS GENERATED - Length: ${dialecticalAnalysis.length} chars`);
      res.json({ dialecticalAnalysis });
    } catch (error) {
      console.error("\u274C DIALECTICAL ANALYSIS ERROR:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to generate dialectical analysis"
      });
    }
  });
  app2.post("/api/study-guide", async (req, res) => {
    try {
      const { selectedText } = req.body;
      if (!selectedText) {
        return res.status(400).json({ error: "Selected text is required" });
      }
      console.log(`\u{1F4DA} GENERATING STUDY GUIDE - Text length: ${selectedText.length} chars`);
      const studyGuide = await generateStudyGuide(selectedText);
      console.log(`\u2705 STUDY GUIDE GENERATED - Length: ${studyGuide.length} chars`);
      res.json({ studyGuide });
    } catch (error) {
      console.error("Study guide generation error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to generate study guide"
      });
    }
  });
  app2.post("/api/generate-podcast", async (req, res) => {
    try {
      const { selectedText, type = "single", prompt, titleA, titleB } = req.body;
      if (!selectedText?.trim()) {
        return res.status(400).json({ error: "Selected text is required" });
      }
      const isTwoDocument = selectedText.includes("DOCUMENT A:") && selectedText.includes("DOCUMENT B:");
      let dialogue;
      if (isTwoDocument) {
        const docAMatch = selectedText.match(/DOCUMENT A:[^\n]*\n([\s\S]*?)(?=(?:\n[-─]+\n|\nDOCUMENT B:))/);
        const docBMatch = selectedText.match(/DOCUMENT B:[^\n]*\n([\s\S]*?)$/);
        const documentA = docAMatch ? docAMatch[1].trim() : "";
        const documentB = docBMatch ? docBMatch[1].trim() : "";
        let twoDocMode = "dialogue";
        if (type === "author-dialogue") {
          twoDocMode = "author-dialogue";
        } else if (type === "single" || type === "normal-single" || type === "custom-single") {
          twoDocMode = "single";
        }
        console.log(`\u{1F399}\uFE0F GENERATING TWO-DOCUMENT PODCAST - Mode: ${twoDocMode}, Titles: ${titleA || "Doc A"} + ${titleB || "Doc B"}`);
        dialogue = await generateTwoDocumentPodcast(
          documentA,
          documentB,
          titleA || "Document A",
          titleB || "Document B",
          twoDocMode,
          prompt || ""
        );
      } else {
        const mode = type.includes("dialogue") ? "two" : "single";
        console.log(`\u{1F399}\uFE0F GENERATING SINGLE-DOC PODCAST - Mode: ${mode}, Custom instructions: ${prompt ? "Yes" : "No"}`);
        dialogue = await generatePodcast(selectedText, mode, prompt || "");
      }
      console.log(`\u2705 PODCAST DIALOGUE GENERATED - Type: ${type}, Length: ${dialogue.length} chars`);
      console.log(`\u{1F3A4} GENERATING REAL PODCAST AUDIO - Type: ${type}`);
      try {
        const azureTTSSimple = await Promise.resolve().then(() => (init_azureTTSSimple(), azureTTSSimple_exports));
        console.log("\u{1F4E6} Azure TTS module imported successfully");
        const audioBuffer = await azureTTSSimple.generateDialogueAudio(dialogue);
        console.log(`\u{1F3B5} REAL PODCAST AUDIO GENERATED - Size: ${audioBuffer.length} bytes`);
        const filename = `podcast-${randomUUID2()}.mp3`;
        const filePath = path.join(process.cwd(), "downloads", filename);
        await fs2.writeFile(filePath, audioBuffer);
        podcastFiles.set(filename, { userId: req.authUser.id, filePath });
        console.log(`\u{1F4BE} Audio saved to: ${filePath}`);
        setTimeout(async () => {
          try {
            await fs2.unlink(filePath);
            podcastFiles.delete(filename);
            console.log(`\u{1F5D1}\uFE0F Cleaned up file: ${filePath}`);
          } catch (err) {
            console.log(`\u26A0\uFE0F Failed to cleanup file: ${filePath}`, err);
          }
        }, 60 * 60 * 1e3);
        res.json({
          script: dialogue,
          audioUrl: `/api/download-podcast/${filename}`,
          filename
        });
        return;
      } catch (audioError) {
        console.error("\u274C Audio generation failed:", audioError);
        console.error("\u274C Error details:", audioError?.message || "Unknown error");
        res.json({
          script: dialogue,
          audioUrl: null,
          audioError: audioError?.message || "Audio generation failed"
        });
      }
    } catch (error) {
      console.error("Error generating complete podcast:", error);
      res.status(500).json({ error: "Failed to generate podcast" });
    }
  });
  app2.get("/api/download-podcast/:filename", async (req, res) => {
    try {
      const { filename } = req.params;
      if (!filename || !filename.match(/^podcast-[a-zA-Z0-9-]+\.[a-zA-Z0-9]+$/)) {
        return res.status(400).json({ error: "Invalid filename" });
      }
      const ownedFile = podcastFiles.get(filename);
      if (!ownedFile || ownedFile.userId !== req.authUser.id) {
        return res.status(404).json({ error: "File not found" });
      }
      const filePath = ownedFile.filePath;
      try {
        await fs2.access(filePath);
      } catch (err) {
        return res.status(404).json({ error: "File not found" });
      }
      res.set({
        "Content-Type": "audio/mpeg",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-cache"
      });
      const fileStream = createReadStream(filePath);
      fileStream.pipe(res);
      console.log(`\u{1F4E5} File downloaded: ${filename}`);
    } catch (error) {
      console.error("Download error:", error);
      res.status(500).json({ error: "Failed to download file" });
    }
  });
  app2.post("/api/podcast-audio", async (req, res) => {
    try {
      const { dialogue, voiceOptions } = req.body;
      if (!dialogue?.trim()) {
        return res.status(400).json({ error: "Dialogue text is required" });
      }
      console.log(`\u{1F3A4} GENERATING PODCAST AUDIO - Length: ${dialogue.length} chars`);
      const speakerVoices = {
        speaker1: voiceOptions?.speaker1 || "en-US-DavisNeural",
        speaker2: voiceOptions?.speaker2 || "en-US-JennyNeural"
      };
      const audioBuffer = await generatePodcastAudio(dialogue, speakerVoices);
      console.log(`\u2705 PODCAST AUDIO GENERATED - Size: ${audioBuffer.length} bytes`);
      res.set({
        "Content-Type": "audio/mpeg",
        "Content-Length": audioBuffer.length.toString(),
        "Content-Disposition": 'attachment; filename="podcast.mp3"'
      });
      res.send(audioBuffer);
    } catch (error) {
      console.error("Error generating podcast audio:", error);
      res.status(500).json({ error: "Failed to generate podcast audio" });
    }
  });
  app2.post("/api/chat/selection", async (req, res) => {
    try {
      const { message, selectedText, documentTitle, provider: provider2 = "openai", conversationHistory = [] } = req.body;
      if (!message || !selectedText) {
        return res.status(400).json({ error: "Message and selectedText are required" });
      }
      const contextPrompt = `You are analyzing selected text from a document titled "${documentTitle}". Here is the selected text:

"${selectedText}"

User question: ${message}

Please provide a helpful response based on the selected text. Keep your response clear and focused on the specific text selection.`;
      let generateChatResponse7;
      switch (provider2.toLowerCase()) {
        case "openai":
          generateChatResponse7 = generateChatResponse;
          break;
        case "anthropic":
          generateChatResponse7 = generateChatResponse2;
          break;
        case "perplexity":
          generateChatResponse7 = generateChatResponse4;
          break;
        case "grok":
        case "zhi5":
          generateChatResponse7 = generateChatResponse5;
          break;
        case "venice":
        case "zhi6":
          generateChatResponse7 = generateChatResponse6;
          break;
        case "deepseek":
        default:
          generateChatResponse7 = generateChatResponse3;
          break;
      }
      const aiResponse = await generateChatResponse7(
        contextPrompt,
        selectedText,
        // Pass selected text as document content
        conversationHistory
      );
      if (aiResponse.error) {
        return res.status(500).json({ error: aiResponse.error });
      }
      const cleanedMessage = removeMarkupSymbols(aiResponse.message);
      res.json({
        message: cleanedMessage
      });
    } catch (error) {
      console.error("Selection chat error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to process selection chat"
      });
    }
  });
  app2.post("/api/chat/contextual", async (req, res) => {
    try {
      const { message, documentContent, documentTitle, conversationHistory = [], provider: provider2 = "openai" } = req.body;
      if (!message) {
        return res.status(400).json({ error: "Message is required" });
      }
      if (!documentContent) {
        return res.status(400).json({ error: "Document content is required" });
      }
      const systemPrompt = `You are a helpful AI assistant analyzing a document titled "${documentTitle || "Document"}". 

The user will ask questions about this document. Use the document content below to provide accurate, helpful answers.

DOCUMENT CONTENT:
${documentContent.substring(0, 5e4)}

${documentContent.length > 5e4 ? "[Document truncated due to length...]" : ""}

Remember previous messages in our conversation and maintain continuity. Be concise but thorough in your responses.`;
      let generateChatResponse7;
      switch (provider2.toLowerCase()) {
        case "openai":
          generateChatResponse7 = generateChatResponse;
          break;
        case "anthropic":
          generateChatResponse7 = generateChatResponse2;
          break;
        case "perplexity":
          generateChatResponse7 = generateChatResponse4;
          break;
        case "grok":
        case "zhi5":
          generateChatResponse7 = generateChatResponse5;
          break;
        case "venice":
        case "zhi6":
          generateChatResponse7 = generateChatResponse6;
          break;
        case "deepseek":
        default:
          generateChatResponse7 = generateChatResponse3;
          break;
      }
      const aiResponse = await generateChatResponse7(
        message,
        systemPrompt,
        conversationHistory
      );
      if (aiResponse.error) {
        return res.status(500).json({ error: aiResponse.error });
      }
      const cleanedResponse = removeMarkupSymbols(aiResponse.message);
      res.json({
        response: cleanedResponse
      });
    } catch (error) {
      console.error("Contextual chat error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to process contextual chat"
      });
    }
  });
  app2.post("/api/chat/message", async (req, res) => {
    try {
      const { message, provider: provider2 = "deepseek" } = req.body;
      console.log(`\u{1F50D} PROVIDER DEBUG - Global Chat: Provider received: "${provider2}"`);
      if (!message) {
        return res.status(400).json({ error: "Message is required" });
      }
      let session = await storage.getChatSessionByDocumentId(0);
      if (!session) {
        session = await storage.createChatSession({ documentId: 0 });
      }
      const messages = await storage.getChatMessages(session.id);
      const conversationHistory = messages.map((msg) => ({
        role: msg.role,
        content: msg.content
      }));
      const userMessageData = {
        sessionId: session.id,
        role: "user",
        content: message
      };
      const validatedUserMessage = insertChatMessageSchema.parse(userMessageData);
      await storage.createChatMessage(validatedUserMessage);
      let generateChatResponse7;
      switch (provider2.toLowerCase()) {
        case "openai":
          console.log(`\u2705 PROVIDER DEBUG - Global Chat Using OpenAI service`);
          generateChatResponse7 = generateChatResponse;
          break;
        case "anthropic":
          console.log(`\u2705 PROVIDER DEBUG - Global Chat Using Anthropic service`);
          generateChatResponse7 = generateChatResponse2;
          break;
        case "perplexity":
          console.log(`\u2705 PROVIDER DEBUG - Global Chat Using Perplexity service`);
          generateChatResponse7 = generateChatResponse4;
          break;
        case "grok":
        case "zhi5":
          console.log(`\u2705 PROVIDER DEBUG - Global Chat Using Grok (ZHI 5) service`);
          generateChatResponse7 = generateChatResponse5;
          break;
        case "venice":
        case "zhi6":
          console.log(`\u2705 PROVIDER DEBUG - Global Chat Using Venice (ZHI 6) service`);
          generateChatResponse7 = generateChatResponse6;
          break;
        case "deepseek":
        default:
          console.log(`\u2705 PROVIDER DEBUG - Global Chat Using DeepSeek service (provider: ${provider2})`);
          generateChatResponse7 = generateChatResponse3;
          break;
      }
      const aiResponse = await generateChatResponse7(
        message,
        "",
        // No document content
        conversationHistory
      );
      if (aiResponse.error) {
        return res.status(500).json({ error: aiResponse.error });
      }
      const cleanedResponse = removeMarkupSymbols(aiResponse.message);
      const aiMessageData = {
        sessionId: session.id,
        role: "assistant",
        content: cleanedResponse
      };
      const validatedAiMessage = insertChatMessageSchema.parse(aiMessageData);
      const savedAiMessage = await storage.createChatMessage(validatedAiMessage);
      res.json({
        id: savedAiMessage.id,
        role: savedAiMessage.role,
        content: savedAiMessage.content,
        timestamp: savedAiMessage.timestamp
      });
    } catch (error) {
      console.error("Chat error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to process chat message"
      });
    }
  });
  app2.post("/api/chat/:documentId/message", async (req, res) => {
    try {
      const documentId = parseInt(req.params.documentId);
      const { message, provider: provider2 = "deepseek", selectedText } = req.body;
      console.log("\u{1F50D} REQUEST BODY DEBUG:", {
        documentId,
        message: message ? `"${message.substring(0, 50)}..."` : "null",
        provider: provider2,
        selectedText: selectedText ? `"${selectedText.substring(0, 100)}..."` : "null"
      });
      console.log(`\u{1F50D} PROVIDER DEBUG - Document Chat: Provider received: "${provider2}"`);
      if (!message) {
        return res.status(400).json({ error: "Message is required" });
      }
      if (isNaN(documentId) || documentId <= 0) {
        console.error(`\u274C Invalid document ID: ${documentId}`);
        return res.status(400).json({ error: "Invalid document ID" });
      }
      const document = await storage.getDocument(documentId);
      if (!document) {
        console.error(`\u274C Document not found for ID: ${documentId}`);
        return res.status(404).json({
          error: "Document not found",
          details: `Document with ID ${documentId} does not exist. Please refresh the page and try uploading your document again.`
        });
      }
      let session = await storage.getChatSessionByDocumentId(documentId);
      if (!session) {
        session = await storage.createChatSession({ documentId });
      }
      const messages = await storage.getChatMessages(session.id);
      const conversationHistory = messages.map((msg) => ({
        role: msg.role,
        content: msg.content
      }));
      const userMessageData = {
        sessionId: session.id,
        role: "user",
        content: message
      };
      const validatedUserMessage = insertChatMessageSchema.parse(userMessageData);
      await storage.createChatMessage(validatedUserMessage);
      let generateChatResponse7;
      switch (provider2.toLowerCase()) {
        case "openai":
          console.log(`\u2705 PROVIDER DEBUG - Document Chat Using OpenAI service`);
          generateChatResponse7 = generateChatResponse;
          break;
        case "anthropic":
          console.log(`\u2705 PROVIDER DEBUG - Document Chat Using Anthropic service`);
          generateChatResponse7 = generateChatResponse2;
          break;
        case "perplexity":
          console.log(`\u2705 PROVIDER DEBUG - Document Chat Using Perplexity service`);
          generateChatResponse7 = generateChatResponse4;
          break;
        case "deepseek":
        default:
          console.log(`\u2705 PROVIDER DEBUG - Document Chat Using DeepSeek service (provider: ${provider2})`);
          generateChatResponse7 = generateChatResponse3;
          break;
      }
      const maxContentLength = 5e4;
      let documentContent = document.content;
      if (document.content.length > maxContentLength) {
        documentContent = document.content.substring(0, maxContentLength) + `

[Note: Document is ${document.content.length} characters. Only first ${maxContentLength} characters shown. For specific sections, please ask the user to use the chunked document view or ask about specific topics.]`;
      }
      console.log("\u{1F50D} SELECTED TEXT DEBUG:", selectedText ? `"${selectedText.substring(0, 200)}..."` : "null");
      let contextualMessage = message;
      let contextualDocumentContent = documentContent;
      if (selectedText && selectedText.trim()) {
        console.log("\u2705 ADDING SELECTED TEXT CONTEXT TO MESSAGE");
        contextualDocumentContent = selectedText;
        contextualMessage = `${message}

CONTEXT: The user has selected a specific passage from their document. Answer their question based ONLY on this selected text below, do not reference the full document:

"${selectedText}"`;
      } else {
        console.log("\u274C NO SELECTED TEXT - using regular message");
        console.log("\u{1F50D} DOCUMENT DEBUG:", { id: document.id, filename: document.filename, contentLength: document.content?.length || 0 });
      }
      const aiResponse = await generateChatResponse7(
        contextualMessage,
        contextualDocumentContent,
        conversationHistory
      );
      if (aiResponse.error) {
        return res.status(500).json({ error: aiResponse.error });
      }
      const cleanedResponse = removeMarkupSymbols(aiResponse.message);
      const aiMessageData = {
        sessionId: session.id,
        role: "assistant",
        content: cleanedResponse
      };
      const validatedAiMessage = insertChatMessageSchema.parse(aiMessageData);
      const savedAiMessage = await storage.createChatMessage(validatedAiMessage);
      res.json({
        id: savedAiMessage.id,
        role: savedAiMessage.role,
        content: savedAiMessage.content,
        timestamp: savedAiMessage.timestamp
      });
    } catch (error) {
      console.error("Chat error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to process chat message"
      });
    }
  });
  app2.get("/api/chat/:documentId/messages", async (req, res) => {
    try {
      const documentId = parseInt(req.params.documentId);
      const session = await storage.getChatSessionByDocumentId(documentId);
      if (!session) {
        return res.json([]);
      }
      const messages = await storage.getChatMessages(session.id);
      res.json(messages);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to get chat messages"
      });
    }
  });
  app2.get("/api/chat/messages", async (req, res) => {
    try {
      const session = await storage.getChatSessionByDocumentId(0);
      if (!session) {
        return res.json([]);
      }
      const messages = await storage.getChatMessages(session.id);
      res.json(messages);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to get chat messages"
      });
    }
  });
  app2.post("/api/rewrite", async (req, res) => {
    try {
      const { text: text2, instructions, provider: provider2 = "deepseek" } = req.body;
      if (!text2 || !instructions) {
        return res.status(400).json({ error: "Text and instructions are required" });
      }
      const rewritePrompt = `Please rewrite the following text according to these instructions: ${instructions}

Original text:
${text2}

IMPORTANT: Provide ONLY the rewritten text. Do not include any commentary, explanations, metadata, notes, or additional remarks. Do not add phrases like "Here is the rewritten text:" or any conclusion statements. Return only the pure rewritten content.`;
      let aiResponse;
      switch (provider2) {
        case "openai":
          aiResponse = await generateChatResponse(rewritePrompt, "", []);
          break;
        case "anthropic":
          aiResponse = await generateChatResponse2(rewritePrompt, "", []);
          break;
        case "perplexity":
          aiResponse = await generateChatResponse4(rewritePrompt, "", []);
          break;
        case "deepseek":
        default:
          aiResponse = await generateChatResponse3(rewritePrompt, "", []);
          break;
      }
      if (aiResponse.error) {
        return res.status(500).json({ error: aiResponse.error });
      }
      const cleanedText = removeMarkupSymbols(aiResponse.message);
      res.json({
        rewrittenText: cleanedText,
        provider: provider2,
        originalLength: text2.length,
        rewrittenLength: cleanedText.length
      });
    } catch (error) {
      console.error("Rewrite error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to rewrite text"
      });
    }
  });
  app2.post("/api/email/send", async (req, res) => {
    try {
      const { subject, content, contentType = "html" } = req.body;
      if (!content) {
        return res.status(400).json({ error: "Content is required" });
      }
      await sendResponseEmail(content);
      res.json({ success: true, message: "Email sent successfully" });
    } catch (error) {
      console.error("Email error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to send email"
      });
    }
  });
  app2.get("/api/documents/:documentId/chunks", async (req, res) => {
    try {
      const documentId = parseInt(req.params.documentId);
      const document = await storage.getDocument(documentId);
      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }
      const chunkedDocument = chunkDocument2(document.content, 1e3);
      res.json(chunkedDocument.chunks);
    } catch (error) {
      console.error("Document chunking error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to chunk document"
      });
    }
  });
  app2.post("/api/documents/synthesize", async (req, res) => {
    try {
      const {
        chunkPairs,
        useChatData = false,
        provider: provider2 = "deepseek",
        sessionId,
        documentAId,
        documentBId
      } = req.body;
      if (!chunkPairs || chunkPairs.length === 0) {
        return res.status(400).json({ error: "Chunk pairs are required" });
      }
      let documentA = null;
      let documentB = null;
      if (documentAId) {
        documentA = await storage.getDocument(documentAId);
      }
      if (documentBId) {
        documentB = await storage.getDocument(documentBId);
      }
      let chatContext = "";
      if (useChatData && sessionId) {
        const messages = await storage.getComparisonMessages(sessionId);
        chatContext = messages.map((msg) => `${msg.role}: ${msg.content}`).join("\n\n");
      }
      let generateChatResponse7;
      switch (provider2.toLowerCase()) {
        case "openai":
          generateChatResponse7 = generateChatResponse;
          break;
        case "anthropic":
          generateChatResponse7 = generateChatResponse2;
          break;
        case "perplexity":
          generateChatResponse7 = generateChatResponse4;
          break;
        case "grok":
        case "zhi5":
          generateChatResponse7 = generateChatResponse5;
          break;
        case "venice":
        case "zhi6":
          generateChatResponse7 = generateChatResponse6;
          break;
        case "deepseek":
        default:
          generateChatResponse7 = generateChatResponse3;
          break;
      }
      const synthesizedSections = [];
      for (const pair of chunkPairs) {
        const { chunkAIndexes = [], chunkBIndexes = [], instructions } = pair;
        let chunkAContent = "";
        if (documentA && chunkAIndexes.length > 0) {
          const chunkedDocA = chunkDocument2(documentA.content, 1e3);
          chunkAContent = chunkAIndexes.map((index2) => chunkedDocA.chunks[index2]?.content || "").join("\n\n");
        }
        let chunkBContent = "";
        if (documentB && chunkBIndexes.length > 0) {
          const chunkedDocB = chunkDocument2(documentB.content, 1e3);
          chunkBContent = chunkBIndexes.map((index2) => chunkedDocB.chunks[index2]?.content || "").join("\n\n");
        }
        let synthesisPrompt = `You are a professional content synthesizer. Your task is to follow the instructions exactly and return ONLY the synthesized content with no introductory text, explanatory notes, or metadata. Do not include phrases like "Here's a dialogue" or "This synthesizes" or any commentary about what you're doing.

Instructions: ${instructions}

`;
        if (chunkAContent && chunkBContent) {
          synthesisPrompt += `Content from Document A:
${chunkAContent}

Content from Document B:
${chunkBContent}`;
        } else if (chunkAContent) {
          synthesisPrompt += `Content to process:
${chunkAContent}`;
        } else if (chunkBContent) {
          synthesisPrompt += `Content to process:
${chunkBContent}`;
        }
        if (chatContext) {
          synthesisPrompt += `

Relevant conversation context:
${chatContext}`;
        }
        synthesisPrompt += `

Remember: Return ONLY the synthesized content. No introductions, explanations, or meta-commentary.`;
        const aiResponse = await generateChatResponse7(synthesisPrompt, "", []);
        if (aiResponse.error) {
          throw new Error(aiResponse.error);
        }
        const cleanedSynthesis = removeMarkupSymbols(aiResponse.message);
        synthesizedSections.push(cleanedSynthesis);
      }
      const finalSynthesis = synthesizedSections.join("\n\n---\n\n");
      res.json({
        synthesizedContent: finalSynthesis,
        sections: synthesizedSections,
        provider: provider2,
        usedChatData: useChatData
      });
    } catch (error) {
      console.error("Document synthesis error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to synthesize documents"
      });
    }
  });
  app2.post("/api/synthesize-documents", async (req, res) => {
    try {
      const { documentA, documentB, titleA = "Document A", titleB = "Document B", customInstructions } = req.body;
      if (!documentA || !documentB) {
        return res.status(400).json({ error: "Both documents are required" });
      }
      console.log(`\u{1F517} SYNTHESIZING DOCUMENTS - A: ${titleA}, B: ${titleB}, Custom instructions: ${customInstructions ? "Yes" : "No"}`);
      const synthesis = await synthesizeDocuments(documentA, documentB, titleA, titleB, customInstructions || "");
      const cleanedSynthesis = removeMarkupSymbols(synthesis);
      console.log(`\u2705 SYNTHESIS COMPLETED - Length: ${cleanedSynthesis.length} chars`);
      res.json({
        synthesis: cleanedSynthesis,
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
    } catch (error) {
      console.error("Document synthesis error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to synthesize documents"
      });
    }
  });
  app2.post("/api/compare-contrast", async (req, res) => {
    try {
      const { documentA, documentB, titleA = "Document A", titleB = "Document B" } = req.body;
      if (!documentA || !documentB) {
        return res.status(400).json({ error: "Both documents are required" });
      }
      console.log(`\u{1F4CA} COMPARE & CONTRAST - ${titleA} vs ${titleB}`);
      const result = await compareDocuments(documentA, documentB, titleA, titleB);
      const cleanedResult = removeMarkupSymbols(result);
      console.log(`\u2705 COMPARISON COMPLETE - Length: ${cleanedResult.length} chars`);
      res.json({ result: cleanedResult, timestamp: (/* @__PURE__ */ new Date()).toISOString() });
    } catch (error) {
      console.error("Compare & Contrast error:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Failed to compare documents" });
    }
  });
  app2.post("/api/compare-mentalities", async (req, res) => {
    try {
      const { documentA, documentB, titleA = "Document A", titleB = "Document B" } = req.body;
      if (!documentA || !documentB) {
        return res.status(400).json({ error: "Both documents are required" });
      }
      console.log(`\u{1F9E0} COMPARE MENTALITIES - ${titleA} vs ${titleB}`);
      const result = await compareMentalities(documentA, documentB, titleA, titleB);
      const cleanedResult = removeMarkupSymbols(result);
      console.log(`\u2705 MENTALITIES ANALYSIS COMPLETE - Length: ${cleanedResult.length} chars`);
      res.json({ result: cleanedResult, timestamp: (/* @__PURE__ */ new Date()).toISOString() });
    } catch (error) {
      console.error("Compare Mentalities error:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Failed to compare mentalities" });
    }
  });
  app2.post("/api/create-dialogue", async (req, res) => {
    try {
      const { documentA, documentB, titleA = "Document A", titleB = "Document B" } = req.body;
      if (!documentA || !documentB) {
        return res.status(400).json({ error: "Both documents are required" });
      }
      console.log(`\u{1F3AD} CREATE DIALOGUE - ${titleA} vs ${titleB}`);
      const result = await createTwoDocDialogue(documentA, documentB, titleA, titleB);
      const cleanedResult = removeMarkupSymbols(result);
      console.log(`\u2705 DIALOGUE COMPLETE - Length: ${cleanedResult.length} chars`);
      res.json({ result: cleanedResult, timestamp: (/* @__PURE__ */ new Date()).toISOString() });
    } catch (error) {
      console.error("Create Dialogue error:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Failed to create dialogue" });
    }
  });
  app2.post("/api/two-doc-question-set", async (req, res) => {
    try {
      const { documentA, documentB, titleA = "Document A", titleB = "Document B" } = req.body;
      if (!documentA || !documentB) {
        return res.status(400).json({ error: "Both documents are required" });
      }
      console.log(`\u{1F4DD} TWO-DOC QUESTION SET - ${titleA} + ${titleB}`);
      const result = await generateTwoDocQuestionSet(documentA, documentB, titleA, titleB);
      const cleanedResult = removeMarkupSymbols(result);
      console.log(`\u2705 QUESTION SET COMPLETE - Length: ${cleanedResult.length} chars`);
      res.json({ result: cleanedResult, timestamp: (/* @__PURE__ */ new Date()).toISOString() });
    } catch (error) {
      console.error("Two-Doc Question Set error:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Failed to generate question set" });
    }
  });
  app2.post("/api/two-doc-mind-map", async (req, res) => {
    try {
      const { documentA, documentB, titleA = "Document A", titleB = "Document B" } = req.body;
      if (!documentA || !documentB) {
        return res.status(400).json({ error: "Both documents are required" });
      }
      console.log(`\u{1F5FA}\uFE0F TWO-DOC MIND MAP - ${titleA} + ${titleB}`);
      const result = await generateTwoDocMindMap(documentA, documentB, titleA, titleB);
      const cleanedResult = removeMarkupSymbols(result);
      console.log(`\u2705 MIND MAP COMPLETE - Length: ${cleanedResult.length} chars`);
      res.json({ result: cleanedResult, timestamp: (/* @__PURE__ */ new Date()).toISOString() });
    } catch (error) {
      console.error("Two-Doc Mind Map error:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Failed to generate mind map" });
    }
  });
  app2.post("/api/compare/message", async (req, res) => {
    try {
      const { message, provider: provider2 = "deepseek", documentAId, documentBId, sessionId } = req.body;
      if (!message) {
        return res.status(400).json({ error: "Message is required" });
      }
      let session;
      if (sessionId) {
        session = await storage.getComparisonSession(sessionId);
        if (session && (session.documentAId !== documentAId || session.documentBId !== documentBId)) {
          session = await storage.updateComparisonSession(sessionId, {
            documentAId: documentAId || null,
            documentBId: documentBId || null
          });
        }
      }
      if (!session) {
        session = await storage.createComparisonSession({
          documentAId: documentAId || null,
          documentBId: documentBId || null
        });
      }
      let documentAContent = "";
      let documentBContent = "";
      if (documentAId) {
        const docA = await storage.getDocument(documentAId);
        if (docA) documentAContent = docA.content;
      }
      if (documentBId) {
        const docB = await storage.getDocument(documentBId);
        if (docB) documentBContent = docB.content;
      }
      const messages = await storage.getComparisonMessages(session.id);
      const conversationHistory = messages.map((msg) => ({
        role: msg.role,
        content: msg.content
      }));
      const userMessageData = {
        sessionId: session.id,
        role: "user",
        content: message
      };
      const validatedUserMessage = insertComparisonMessageSchema.parse(userMessageData);
      await storage.createComparisonMessage(validatedUserMessage);
      let generateChatResponse7;
      switch (provider2.toLowerCase()) {
        case "openai":
          generateChatResponse7 = generateChatResponse;
          break;
        case "anthropic":
          generateChatResponse7 = generateChatResponse2;
          break;
        case "perplexity":
          generateChatResponse7 = generateChatResponse4;
          break;
        case "grok":
        case "zhi5":
          generateChatResponse7 = generateChatResponse5;
          break;
        case "venice":
        case "zhi6":
          generateChatResponse7 = generateChatResponse6;
          break;
        case "deepseek":
        default:
          generateChatResponse7 = generateChatResponse3;
          break;
      }
      const maxContentLength = 25e3;
      let truncatedDocAContent = documentAContent;
      let truncatedDocBContent = documentBContent;
      if (documentAContent.length > maxContentLength) {
        truncatedDocAContent = documentAContent.substring(0, maxContentLength) + `

[Note: Document A is ${documentAContent.length} characters. Only first ${maxContentLength} characters shown. For specific sections, please ask about particular topics or use the chunked document view.]`;
      }
      if (documentBContent.length > maxContentLength) {
        truncatedDocBContent = documentBContent.substring(0, maxContentLength) + `

[Note: Document B is ${documentBContent.length} characters. Only first ${maxContentLength} characters shown. For specific sections, please ask about particular topics or use the chunked document view.]`;
      }
      let documentContext = "";
      if (truncatedDocAContent && truncatedDocBContent) {
        documentContext = `Document A:
${truncatedDocAContent}

Document B:
${truncatedDocBContent}`;
      } else if (truncatedDocAContent) {
        documentContext = `Document A:
${truncatedDocAContent}`;
      } else if (truncatedDocBContent) {
        documentContext = `Document B:
${truncatedDocBContent}`;
      }
      const aiResponse = await generateChatResponse7(
        message,
        documentContext,
        conversationHistory
      );
      if (aiResponse.error) {
        return res.status(500).json({ error: aiResponse.error });
      }
      const cleanedResponse = removeMarkupSymbols(aiResponse.message);
      const aiMessageData = {
        sessionId: session.id,
        role: "assistant",
        content: cleanedResponse
      };
      const validatedAiMessage = insertComparisonMessageSchema.parse(aiMessageData);
      const savedAiMessage = await storage.createComparisonMessage(validatedAiMessage);
      res.json({
        sessionId: session.id,
        id: savedAiMessage.id,
        role: savedAiMessage.role,
        content: savedAiMessage.content,
        timestamp: savedAiMessage.timestamp
      });
    } catch (error) {
      console.error("Comparison chat error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to process comparison message"
      });
    }
  });
  app2.get("/api/compare/messages/:sessionId", async (req, res) => {
    try {
      const sessionId = parseInt(req.params.sessionId);
      const messages = await storage.getComparisonMessages(sessionId);
      res.json(messages);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to get comparison messages"
      });
    }
  });
  app2.post("/api/generate-summary-thesis", async (req, res) => {
    try {
      const { selectedText, provider: provider2 = "deepseek" } = req.body;
      if (!selectedText || selectedText.trim().length === 0) {
        return res.status(400).json({ error: "Selected text is required" });
      }
      console.log(`\u{1F4DD} GENERATING SUMMARY+THESIS - Provider: ${provider2}, Text length: ${selectedText.length}`);
      const prompt = `Summarize the selected passage in the following format:

Thesis: [Concise 1\u20132 sentence main claim].

Summary: [3\u20136 sentences explaining the logic, background, and implications].

Focus on clarity, conceptual structure, and explanatory relevance. Avoid repeating the original text. Prioritize insight over coverage.

Selected passage:
"""
${selectedText}
"""

Important: Format your response exactly as specified with "Thesis:" and "Summary:" headers. Be concise and insightful.`;
      let generateChatResponse7;
      switch (provider2.toLowerCase()) {
        case "openai":
          generateChatResponse7 = generateChatResponse;
          break;
        case "anthropic":
          generateChatResponse7 = generateChatResponse2;
          break;
        case "perplexity":
          generateChatResponse7 = generateChatResponse4;
          break;
        case "grok":
        case "zhi5":
          generateChatResponse7 = generateChatResponse5;
          break;
        case "venice":
        case "zhi6":
          generateChatResponse7 = generateChatResponse6;
          break;
        case "deepseek":
        default:
          generateChatResponse7 = generateChatResponse3;
          break;
      }
      const response = await generateChatResponse7(prompt, selectedText, []);
      if (response.error) {
        return res.status(500).json({ error: response.error });
      }
      const cleanedContent = removeMarkupSymbols(response.message);
      console.log(`\u2705 SUMMARY+THESIS GENERATED - Provider: ${provider2}, Length: ${cleanedContent.length} chars`);
      res.json({ summaryThesis: cleanedContent });
    } catch (error) {
      console.error("Summary+Thesis generation error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to generate summary+thesis"
      });
    }
  });
  app2.post("/api/generate-thesis-deep-dive", async (req, res) => {
    try {
      const { selectedText, provider: provider2 = "deepseek", comparisonTarget } = req.body;
      if (!selectedText || selectedText.trim().length === 0) {
        return res.status(400).json({ error: "Selected text is required" });
      }
      console.log(`\u{1F50D} GENERATING THESIS DEEP-DIVE - Provider: ${provider2}, Text length: ${selectedText.length}`);
      let prompt = `Extract the core thesis of the selected passage. Then:
(a) Quote the author's original wording of the thesis.
(b) Explain the practical or theoretical relevance of the thesis in a contemporary context.
(c) Cross-check the thesis with major modern thinkers or fields (e.g. neuroscience, philosophy of mind, AI, cognitive science, education). Indicate points of agreement, contradiction, or obsolescence. Keep the output dense and analytical.

Format the response using the following labeled sections:

Extracted Thesis: [Identify and state the central argument clearly]

Original Wording: [Quote the author's exact phrasing of the thesis from the text]

Modern Applications: [Explain contemporary relevance and practical implications]

Cross-Comparison: [Compare with modern thinkers/fields, noting agreements, contradictions, or obsolescence]

Selected passage:
"""
${selectedText}
"""`;
      if (comparisonTarget && comparisonTarget.trim()) {
        prompt += `

Specific comparison focus: Compare the thesis against ${comparisonTarget}. Provide detailed analysis of similarities, differences, and theoretical evolution.`;
      }
      prompt += `

Important: Format your response exactly as specified with the four labeled sections. Be dense, analytical, and scholarly in your approach.`;
      let generateChatResponse7;
      switch (provider2.toLowerCase()) {
        case "openai":
          generateChatResponse7 = generateChatResponse;
          break;
        case "anthropic":
          generateChatResponse7 = generateChatResponse2;
          break;
        case "perplexity":
          generateChatResponse7 = generateChatResponse4;
          break;
        case "grok":
        case "zhi5":
          generateChatResponse7 = generateChatResponse5;
          break;
        case "venice":
        case "zhi6":
          generateChatResponse7 = generateChatResponse6;
          break;
        case "deepseek":
        default:
          generateChatResponse7 = generateChatResponse3;
          break;
      }
      const response = await generateChatResponse7(prompt, selectedText, []);
      if (response.error) {
        return res.status(500).json({ error: response.error });
      }
      const cleanedContent = removeMarkupSymbols(response.message);
      console.log(`\u2705 THESIS DEEP-DIVE GENERATED - Provider: ${provider2}, Length: ${cleanedContent.length} chars`);
      res.json({ thesisDeepDive: cleanedContent });
    } catch (error) {
      console.error("Thesis Deep-Dive generation error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to generate thesis deep-dive"
      });
    }
  });
  app2.post("/api/generate-suggested-readings", async (req, res) => {
    try {
      const { selectedText, provider: provider2 = "deepseek" } = req.body;
      if (!selectedText || selectedText.trim().length === 0) {
        return res.status(400).json({ error: "Selected text is required" });
      }
      console.log(`\u{1F4DA} GENERATING SUGGESTED READINGS - Provider: ${provider2}, Text length: ${selectedText.length}`);
      const prompt = `Based on the themes, concepts, and subject matter in the selected passage, generate a list of relevant academic or intellectual works (books, articles, or essays). Include both historical and contemporary sources. For each item, provide:
(a) Full title
(b) Author
(c) A one-sentence explanation of its relevance.

Return a list of 5\u201310 entries. Each entry should have this format:

Title by Author \u2014 [1-sentence relevance summary]

Focus on well-known, influential works that are genuinely relevant to the themes and concepts in the passage. Include both foundational historical texts and important contemporary scholarship. Be specific and accurate with titles and authors.

Selected passage:
"""
${selectedText}
"""

Important: Format each entry exactly as specified: "Title by Author \u2014 [relevance summary]". Provide 7-10 high-quality, genuinely relevant academic works.`;
      let generateChatResponse7;
      switch (provider2.toLowerCase()) {
        case "openai":
          generateChatResponse7 = generateChatResponse;
          break;
        case "anthropic":
          generateChatResponse7 = generateChatResponse2;
          break;
        case "perplexity":
          generateChatResponse7 = generateChatResponse4;
          break;
        case "grok":
        case "zhi5":
          generateChatResponse7 = generateChatResponse5;
          break;
        case "venice":
        case "zhi6":
          generateChatResponse7 = generateChatResponse6;
          break;
        case "deepseek":
        default:
          generateChatResponse7 = generateChatResponse3;
          break;
      }
      const response = await generateChatResponse7(prompt, selectedText, []);
      if (response.error) {
        return res.status(500).json({ error: response.error });
      }
      const cleanedContent = removeMarkupSymbols(response.message);
      console.log(`\u2705 SUGGESTED READINGS GENERATED - Provider: ${provider2}, Length: ${cleanedContent.length} chars`);
      res.json({ suggestedReadings: cleanedContent });
    } catch (error) {
      console.error("Suggested Readings generation error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to generate suggested readings"
      });
    }
  });
  app2.post("/api/generate-podcast-script", async (req, res) => {
    try {
      const { documentId, selectedText, mode, customInstructions } = req.body;
      if (!documentId) {
        return res.status(400).json({ error: "Document ID is required" });
      }
      const document = await storage.getDocument(documentId);
      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }
      const contentToUse = selectedText || document.content;
      let prompt = "";
      switch (mode) {
        case "normal-single":
          prompt = `Create an engaging single-person podcast script about the following content. The script should be conversational, informative, and suitable for audio narration. Include natural pauses and emphasis where appropriate.

IMPORTANT: Keep the script to approximately 450-500 words maximum to fit within a 3.5 minute podcast episode. Make it a complete, self-contained episode that naturally concludes within this timeframe.

Content: ${contentToUse}

Format the script as a natural monologue with clear sections and smooth transitions. Keep it engaging and educational.`;
          break;
        case "normal-dialogue":
          prompt = `Create an engaging two-person podcast dialogue about the following content. Format it as a conversation between HOST and GUEST, with natural back-and-forth discussion. Make it informative yet conversational.

IMPORTANT: Keep the total dialogue to approximately 450-500 words maximum to fit within a 3.5 minute podcast episode. Make it a complete, self-contained episode that naturally concludes within this timeframe.

Content: ${contentToUse}

Format:
HOST: [dialogue]
GUEST: [dialogue]

Make the conversation flow naturally with questions, explanations, and insights. The hosts should build on each other's points and create an engaging discussion.`;
          break;
        case "custom-single":
          prompt = `Create a single-person podcast script based on these custom instructions: ${customInstructions}

IMPORTANT: Keep the script to approximately 450-500 words maximum to fit within a 3.5 minute podcast episode. Make it a complete, self-contained episode that naturally concludes within this timeframe.

Content to discuss: ${contentToUse}

Follow the custom instructions provided while creating an engaging audio script suitable for one narrator. Maintain a conversational and engaging tone.`;
          break;
        case "custom-dialogue":
          prompt = `Create a two-person podcast dialogue based on these custom instructions: ${customInstructions}

IMPORTANT: Keep the total dialogue to approximately 450-500 words maximum to fit within a 3.5 minute podcast episode. Make it a complete, self-contained episode that naturally concludes within this timeframe.

Content to discuss: ${contentToUse}

Format:
HOST: [dialogue]
GUEST: [dialogue]

Follow the custom instructions provided while creating an engaging conversation between two hosts. Make sure both hosts contribute meaningfully to the discussion.`;
          break;
        default:
          return res.status(400).json({ error: "Invalid podcast mode" });
      }
      const scriptResponse = await generateChatResponse(
        prompt,
        "",
        []
      );
      if (scriptResponse.error) {
        return res.status(500).json({ error: scriptResponse.error });
      }
      res.json({ script: scriptResponse.message });
    } catch (error) {
      console.error("Podcast script generation error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to generate podcast script"
      });
    }
  });
  const audioCache = /* @__PURE__ */ new Map();
  app2.post("/api/generate-podcast-audio", async (req, res) => {
    try {
      const { script, mode } = req.body;
      if (!script) {
        return res.status(400).json({ error: "Script is required" });
      }
      console.log(`\u{1F399}\uFE0F PODCAST AUDIO GENERATION - Mode: ${mode}, Script length: ${script.length} chars`);
      if (process.env.OPENAI_API_KEY) {
        try {
          const OpenAI3 = (await import("openai")).default;
          const openai2 = new OpenAI3({ apiKey: process.env.OPENAI_API_KEY });
          if (mode === "normal-dialogue" || mode === "custom-dialogue") {
            console.log("\u{1F3A4} Using OpenAI TTS with dual voices for dialogue...");
            const lines = script.split("\n").filter((line) => line.trim());
            const audioBuffers = [];
            for (const line of lines) {
              const speakerMatch = line.match(/^(HOST|GUEST):\s*(.*)$/);
              if (speakerMatch) {
                const [, speaker, text2] = speakerMatch;
                const cleanText = text2.trim().replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1").replace(/#{1,6}\s*/g, "").replace(/\[([^\]]*)\]/g, "").replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
                if (cleanText.length > 0) {
                  const voice = speaker === "HOST" ? "alloy" : "nova";
                  const response = await openai2.audio.speech.create({
                    model: "tts-1",
                    voice,
                    input: cleanText,
                    response_format: "mp3"
                  });
                  const segmentBuffer = Buffer.from(await response.arrayBuffer());
                  audioBuffers.push(segmentBuffer);
                  const silenceBuffer = Buffer.alloc(8e3);
                  audioBuffers.push(silenceBuffer);
                }
              }
            }
            const finalAudio = Buffer.concat(audioBuffers);
            const audioId2 = randomUUID2();
            audioCache.set(audioId2, { userId: req.authUser.id, buffer: finalAudio });
            console.log(`\u2705 OPENAI DUAL-VOICE PODCAST GENERATED - ID: ${audioId2}, Size: ${finalAudio.length} bytes`);
            res.json({ audioUrl: `/api/audio/${audioId2}` });
            return;
          } else {
            console.log("\u{1F3A4} Using OpenAI TTS with single Alloy voice...");
            const cleanScript = script.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1").replace(/#{1,6}\s*/g, "").replace(/\[([^\]]*)\]/g, "").replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
            const response = await openai2.audio.speech.create({
              model: "tts-1",
              voice: "alloy",
              // High-quality Alloy voice
              input: cleanScript,
              response_format: "mp3"
            });
            const audioBuffer = Buffer.from(await response.arrayBuffer());
            const audioId2 = randomUUID2();
            audioCache.set(audioId2, { userId: req.authUser.id, buffer: audioBuffer });
            console.log(`\u2705 OPENAI SINGLE-VOICE PODCAST GENERATED - ID: ${audioId2}, Size: ${audioBuffer.length} bytes`);
            res.json({ audioUrl: `/api/audio/${audioId2}` });
            return;
          }
        } catch (openaiError) {
          console.error("OpenAI TTS error, trying fallback:", openaiError);
        }
      }
      if (process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION) {
        try {
          console.log("\u{1F3A4} Falling back to Azure Speech...");
          const azureSpeechService = await Promise.resolve().then(() => (init_azureSpeech(), azureSpeech_exports));
          let audioBuffer;
          if (mode === "normal-dialogue" || mode === "custom-dialogue") {
            audioBuffer = await azureSpeechService.generatePodcastAudio(script, {
              speaker1: "en-US-DavisNeural",
              speaker2: "en-US-JennyNeural"
            });
          } else {
            audioBuffer = await azureSpeechService.synthesizeSpeech(script, "en-US-JennyNeural");
          }
          const audioId2 = randomUUID2();
          audioCache.set(audioId2, { userId: req.authUser.id, buffer: audioBuffer });
          console.log(`\u2705 AZURE PODCAST GENERATED - ID: ${audioId2}, Size: ${audioBuffer.length} bytes`);
          res.json({ audioUrl: `/api/audio/${audioId2}` });
          return;
        } catch (azureError) {
          console.error("Azure Speech error, falling back to demo mode:", azureError);
        }
      }
      console.log("Creating demo audio (Azure Speech not available)");
      await new Promise((resolve) => setTimeout(resolve, 2e3));
      const demoAudioBuffer = Buffer.from([
        255,
        251,
        16,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0
      ]);
      const audioId = randomUUID2();
      audioCache.set(audioId, { userId: req.authUser.id, buffer: demoAudioBuffer });
      console.log(`\u2705 PODCAST DEMO AUDIO GENERATED - ID: ${audioId}`);
      res.json({ audioUrl: `/api/audio/${audioId}` });
    } catch (error) {
      console.error("Podcast audio generation error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to generate podcast audio"
      });
    }
  });
  app2.get("/api/audio/:audioId", (req, res) => {
    const { audioId } = req.params;
    const audio = audioCache.get(audioId);
    if (!audio || audio.userId !== req.authUser.id) {
      return res.status(404).json({ error: "Audio not found" });
    }
    const audioBuffer = audio.buffer;
    const isDownload = req.query.download === "true";
    const headers = {
      "Content-Type": "audio/mpeg",
      "Content-Length": audioBuffer.length.toString(),
      "Cache-Control": "private, max-age=3600",
      "Accept-Ranges": "bytes"
    };
    if (isDownload) {
      headers["Content-Disposition"] = `attachment; filename="podcast-${audioId}.mp3"`;
      headers["Content-Transfer-Encoding"] = "binary";
      headers["Content-Type"] = "application/octet-stream";
    }
    res.set(headers);
    res.send(audioBuffer);
  });
  app2.get("/api/download-audio/:audioId", (req, res) => {
    const { audioId } = req.params;
    const audio = audioCache.get(audioId);
    if (!audio || audio.userId !== req.authUser.id) {
      return res.status(404).json({ error: "Audio not found" });
    }
    const audioBuffer = audio.buffer;
    res.set({
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="podcast-${audioId}.mp3"`,
      "Content-Length": audioBuffer.length.toString(),
      "Content-Transfer-Encoding": "binary",
      "Pragma": "no-cache",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Expires": "0"
    });
    res.send(audioBuffer);
  });
  app2.post("/api/rewrite-content", async (req, res) => {
    try {
      const { documentId, selectedText, instructions } = req.body;
      let contentToRewrite = "";
      if (selectedText && selectedText.trim()) {
        contentToRewrite = selectedText.trim();
      } else if (documentId) {
        const document = await storage.getDocument(documentId);
        if (!document) {
          return res.status(404).json({ error: "Document not found" });
        }
        contentToRewrite = document.content;
      } else {
        return res.status(400).json({ error: "Either documentId or selectedText is required" });
      }
      console.log(`\u{1F504} REWRITE REQUEST (Outline-Aware) - Instructions: "${instructions.substring(0, 100)}...", Content length: ${contentToRewrite.length}`);
      const rewrittenContent = await rewriteText(contentToRewrite, instructions.trim());
      const cleanedRewrittenContent = removeMarkupSymbols(rewrittenContent);
      console.log(`\u2705 REWRITE COMPLETED - Output length: ${cleanedRewrittenContent.length} chars`);
      res.json({ rewrittenContent: cleanedRewrittenContent });
    } catch (error) {
      console.error("Content rewrite error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Failed to rewrite content"
      });
    }
  });
  app2.post("/api/generate-test", async (req, res) => {
    try {
      const { selectedText, difficulty = 5 } = req.body;
      if (!selectedText?.trim()) {
        return res.status(400).json({ error: "Selected text is required" });
      }
      console.log(`\u{1F4DD} GENERATING TEST - Difficulty: ${difficulty}/10, Text length: ${selectedText.length} chars`);
      const testData = await generateTest(selectedText, difficulty);
      console.log(`\u2705 TEST GENERATED - ${testData.questions?.length} questions`);
      res.json(testData);
    } catch (error) {
      console.error("Error generating test:", error);
      res.status(500).json({ error: "Failed to generate test" });
    }
  });
  app2.post("/api/grade-test", async (req, res) => {
    try {
      const { questions, userAnswers, selectedText } = req.body;
      if (!questions || !userAnswers) {
        return res.status(400).json({ error: "Questions and user answers are required" });
      }
      console.log(`\u{1F50D} GRADING TEST - ${questions.length} questions`);
      const gradingData = await gradeTest(questions, userAnswers, selectedText);
      console.log(`\u2705 TEST GRADED - Score: ${gradingData.score}/${gradingData.totalQuestions}`);
      res.json(gradingData);
    } catch (error) {
      console.error("Error grading test:", error);
      res.status(500).json({ error: "Failed to grade test" });
    }
  });
  app2.post("/api/two-doc-test", async (req, res) => {
    try {
      const { documentA, documentB, titleA, titleB, difficulty = 5 } = req.body;
      if (!documentA?.trim() || !documentB?.trim()) {
        return res.status(400).json({ error: "Both documents are required" });
      }
      console.log(`\u{1F4DD} GENERATING TWO-DOCUMENT TEST`);
      console.log(`   Document A: "${titleA}" (${documentA.length} chars)`);
      console.log(`   Document B: "${titleB}" (${documentB.length} chars)`);
      console.log(`   Difficulty: ${difficulty}/10`);
      const testData = await generateTwoDocTest(documentA, documentB, titleA, titleB, difficulty);
      console.log(`\u2705 TWO-DOC TEST GENERATED - ${testData.questions.length} questions`);
      res.json(testData);
    } catch (error) {
      console.error("Error generating two-document test:", error);
      res.status(500).json({ error: "Failed to generate two-document test" });
    }
  });
  app2.post("/api/two-doc-test/grade", async (req, res) => {
    try {
      const { questions, userAnswers } = req.body;
      if (!questions || !userAnswers) {
        return res.status(400).json({ error: "Questions and user answers are required" });
      }
      console.log(`\u{1F50D} GRADING TWO-DOCUMENT TEST - ${questions.length} questions`);
      const gradingData = await gradeTwoDocTest(questions, userAnswers);
      console.log(`\u2705 TWO-DOC TEST GRADED - Score: ${gradingData.score}/${gradingData.totalQuestions}`);
      res.json(gradingData);
    } catch (error) {
      console.error("Error grading two-document test:", error);
      res.status(500).json({ error: "Failed to grade two-document test" });
    }
  });
  app2.post("/api/generate-strict-outline", async (req, res) => {
    try {
      const { text: text2 } = req.body;
      if (!text2?.trim()) {
        return res.status(400).json({ error: "Text is required" });
      }
      console.log(`\u{1F4CB} GENERATING STRICT OUTLINE - Text length: ${text2.length}`);
      const outline = await generateStrictOutline(text2);
      console.log(`\u2705 STRICT OUTLINE GENERATED - ${outline.sections.length} sections`);
      res.json(outline);
    } catch (error) {
      console.error("Error generating strict outline:", error);
      res.status(500).json({ error: "Failed to generate strict outline" });
    }
  });
  app2.post("/api/generate-full-document", async (req, res) => {
    try {
      const { text: text2, customInstructions, showOutlineFirst } = req.body;
      if (!text2?.trim()) {
        return res.status(400).json({ error: "Text is required" });
      }
      console.log(`\u{1F4C4} GENERATING FULL DOCUMENT - Text length: ${text2.length}, Show outline first: ${showOutlineFirst}`);
      if (showOutlineFirst) {
        const outline = await generateStrictOutline(text2);
        console.log(`\u2705 OUTLINE GENERATED FIRST - ${outline.sections.length} sections`);
        res.json({ outline, document: null, stage: "outline" });
      } else {
        const document = await generateFullDocument(text2, customInstructions);
        console.log(`\u2705 FULL DOCUMENT GENERATED - ${document.length} chars`);
        res.json({ outline: null, document, stage: "complete" });
      }
    } catch (error) {
      console.error("Error generating full document:", error);
      res.status(500).json({ error: "Failed to generate full document" });
    }
  });
  app2.post("/api/generate-full-document-from-outline", async (req, res) => {
    try {
      const { text: text2, customInstructions, outline } = req.body;
      if (!text2?.trim()) {
        return res.status(400).json({ error: "Text is required" });
      }
      if (!outline) {
        return res.status(400).json({ error: "Outline is required" });
      }
      console.log(`\u{1F4C4} GENERATING FULL DOCUMENT FROM OUTLINE - Text length: ${text2.length}`);
      const document = await generateFullDocument(text2, customInstructions);
      console.log(`\u2705 FULL DOCUMENT GENERATED - ${document.length} chars`);
      res.json({ outline, document, stage: "complete" });
    } catch (error) {
      console.error("Error generating full document from outline:", error);
      res.status(500).json({ error: "Failed to generate full document" });
    }
  });
  const httpServer = createServer(app2);
  return httpServer;
}

// server/vite.ts
import express from "express";
import fs3 from "fs";
import path3 from "path";
import { createServer as createViteServer, createLogger } from "vite";

// vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path2 from "path";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";
var vite_config_default = defineConfig({
  plugins: [
    react(),
    runtimeErrorOverlay(),
    ...process.env.NODE_ENV !== "production" && process.env.REPL_ID !== void 0 ? [
      await import("@replit/vite-plugin-cartographer").then(
        (m) => m.cartographer()
      )
    ] : []
  ],
  resolve: {
    alias: {
      "@": path2.resolve(import.meta.dirname, "client", "src"),
      "@shared": path2.resolve(import.meta.dirname, "shared"),
      "@assets": path2.resolve(import.meta.dirname, "attached_assets")
    }
  },
  root: path2.resolve(import.meta.dirname, "client"),
  build: {
    outDir: path2.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true
  },
  server: {
    fs: {
      strict: true,
      deny: ["**/.*"]
    }
  }
});

// server/vite.ts
import { nanoid } from "nanoid";
var viteLogger = createLogger();
function log(message, source = "express") {
  const formattedTime = (/* @__PURE__ */ new Date()).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  });
  console.log(`${formattedTime} [${source}] ${message}`);
}
async function setupVite(app2, server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true
  };
  const vite = await createViteServer({
    ...vite_config_default,
    configFile: false,
    customLogger: {
      ...viteLogger,
      error: (msg, options) => {
        viteLogger.error(msg, options);
        process.exit(1);
      }
    },
    server: serverOptions,
    appType: "custom"
  });
  app2.use(vite.middlewares);
  app2.use("*", async (req, res, next) => {
    const url = req.originalUrl;
    try {
      const clientTemplate = path3.resolve(
        import.meta.dirname,
        "..",
        "client",
        "index.html"
      );
      let template = await fs3.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e);
      next(e);
    }
  });
}
function serveStatic(app2) {
  const distPath = path3.resolve(import.meta.dirname, "public");
  if (!fs3.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }
  app2.use(express.static(distPath));
  app2.use("*", (_req, res) => {
    res.sendFile(path3.resolve(distPath, "index.html"));
  });
}

// server/auth.ts
init_schema();
init_db();
init_authContext();
import { createHash as createHash3, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { and as and4, eq as eq5, gt as gt2, isNull as isNull3, lt as lt2, sql as sql2 } from "drizzle-orm";
var COOKIE = "lbc_session";
var OAUTH_COOKIE = "lbc_oauth";
var SESSION_DAYS = 30;
var GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
var GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} environment variable is not set`);
  return value;
}
function hash2(value) {
  return createHash3("sha256").update(value).digest("hex");
}
function cookies(req) {
  return Object.fromEntries((req.headers.cookie ?? "").split(";").map((v) => {
    const at = v.indexOf("=");
    return at < 0 ? [v.trim(), ""] : [v.slice(0, at).trim(), v.slice(at + 1)];
  }).filter((v) => v[0]).map(([k, v]) => [k, decodeURIComponent(v ?? "")]));
}
function secure(req) {
  return req.secure || req.headers["x-forwarded-proto"] === "https" || process.env.NODE_ENV === "production";
}
function cookie(name, value, req, maxAge) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure(req) ? "; Secure" : ""}`;
}
function origin(req) {
  const proto = String(req.headers["x-forwarded-proto"] ?? req.protocol).split(",")[0].trim();
  const host = String(req.headers["x-forwarded-host"] ?? req.headers.host ?? "").split(",")[0].trim().toLowerCase();
  const hostname = host.replace(/:\d+$/, "");
  const allowed = new Set([
    "livingbookcreator.xyz",
    "www.livingbookcreator.xyz",
    "livingbookxyz-1.replit.app",
    process.env.REPLIT_DEV_DOMAIN,
    ...(process.env.REPLIT_DOMAINS ?? "").split(",").map((value) => value.trim()),
    ...process.env.NODE_ENV === "development" ? ["localhost", "127.0.0.1"] : []
  ].filter((value) => Boolean(value)));
  if (!allowed.has(hostname) || !["http", "https"].includes(proto)) throw new Error("Unrecognized application origin");
  return `${proto}://${host}`;
}
function localReturn(value) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}
function signState(payload) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", required("SESSION_SECRET")).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}
function verifyState(value) {
  const [encoded, signature] = value.split(".");
  if (!encoded || !signature) throw new Error("Invalid OAuth state");
  const expected = createHmac("sha256", required("SESSION_SECRET")).update(encoded).digest();
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new Error("Invalid OAuth state");
  const payload = JSON.parse(Buffer.from(encoded, "base64url").toString());
  if (payload.expires < Date.now()) throw new Error("OAuth request expired");
  return payload;
}
async function loadUser(req) {
  const token = cookies(req)[COOKIE];
  if (!token) return null;
  const [row] = await db.select({
    sessionId: authSessions.id,
    id: users.id,
    email: users.email,
    name: users.name,
    pictureUrl: users.pictureUrl,
    isGuest: users.isGuest,
    generatedWords: users.generatedWords
  }).from(authSessions).innerJoin(users, eq5(users.id, authSessions.userId)).where(and4(
    eq5(authSessions.tokenHash, hash2(token)),
    gt2(authSessions.expiresAt, /* @__PURE__ */ new Date()),
    isNull3(authSessions.revokedAt)
  )).limit(1);
  return row ? { sessionId: row.sessionId, user: { id: row.id, email: row.email, name: row.name, pictureUrl: row.pictureUrl, isGuest: row.isGuest, generatedWords: row.generatedWords } } : null;
}
async function issueSession(user, req, res) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 864e5);
  const [session] = await db.insert(authSessions).values({ userId: user.id, tokenHash: hash2(token), expiresAt }).returning({ id: authSessions.id });
  res.append("Set-Cookie", cookie(COOKIE, token, req, SESSION_DAYS * 86400));
  return { sessionId: session.id, user: { id: user.id, email: user.email, name: user.name, pictureUrl: user.pictureUrl, isGuest: user.isGuest, generatedWords: user.generatedWords } };
}
async function createGuest(req, res) {
  const [user] = await db.insert(users).values({ name: "Guest", isGuest: true }).returning();
  return issueSession(user, req, res);
}
async function createDevelopmentOwner(req, res) {
  const [user] = await db.insert(users).values({
    googleSubject: "development-owner",
    name: "Development Owner",
    isGuest: false
  }).onConflictDoUpdate({
    target: users.googleSubject,
    set: { name: "Development Owner", isGuest: false, updatedAt: /* @__PURE__ */ new Date() }
  }).returning();
  return issueSession(user, req, res);
}
function guestAccessAllowed() {
  return process.env.NODE_ENV === "production" || Boolean(process.env.REPLIT_DEPLOYMENT);
}
function developmentAccess() {
  return process.env.NODE_ENV === "development" && !process.env.REPLIT_DEPLOYMENT;
}
async function createEnvironmentSession(req, res) {
  if (developmentAccess()) return createDevelopmentOwner(req, res);
  if (guestAccessAllowed()) return createGuest(req, res);
  return null;
}
function registerAuthRoutes(app2) {
  app2.get("/api/auth/google", (req, res) => {
    const state = randomBytes(24).toString("base64url");
    const nonce = randomBytes(24).toString("base64url");
    const verifier = randomBytes(32).toString("base64url");
    const challenge = createHash3("sha256").update(verifier).digest("base64url");
    const returnTo = localReturn(req.query.returnTo);
    res.setHeader("Set-Cookie", cookie(OAUTH_COOKIE, signState({ state, nonce, verifier, returnTo, expires: Date.now() + 10 * 6e4 }), req, 600));
    const callback = `${origin(req)}/api/auth/google/callback`;
    const params = new URLSearchParams({ client_id: required("GOOGLE_CLIENT_ID"), redirect_uri: callback, response_type: "code", scope: "openid email profile", state, nonce, code_challenge: challenge, code_challenge_method: "S256", prompt: "select_account" });
    res.redirect(`${GOOGLE_AUTH}?${params}`);
  });
  app2.get("/api/auth/google/callback", async (req, res, next) => {
    try {
      const saved = verifyState(cookies(req)[OAUTH_COOKIE] ?? "");
      if (typeof req.query.state !== "string" || req.query.state !== saved.state || typeof req.query.code !== "string") throw new Error("Invalid OAuth callback");
      const callback = `${origin(req)}/api/auth/google/callback`;
      const tokenResponse = await fetch(GOOGLE_TOKEN, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code: req.query.code, client_id: required("GOOGLE_CLIENT_ID"), client_secret: required("GOOGLE_CLIENT_SECRET"), redirect_uri: callback, grant_type: "authorization_code", code_verifier: saved.verifier }) });
      if (!tokenResponse.ok) throw new Error("Google token exchange failed");
      const tokens = await tokenResponse.json();
      if (!tokens.id_token) throw new Error("Google did not return an identity token");
      const ticket = await new OAuth2Client(required("GOOGLE_CLIENT_ID")).verifyIdToken({ idToken: tokens.id_token, audience: required("GOOGLE_CLIENT_ID") });
      const profile = ticket.getPayload();
      if (!profile?.sub || !profile.email || profile.email_verified !== true || profile.nonce !== saved.nonce) throw new Error("Google identity could not be verified");
      const googleSubject = profile.sub;
      const email = profile.email;
      const name = profile.name ?? email;
      const pictureUrl = profile.picture ?? null;
      const currentAuth = await loadUser(req);
      const guestUserId = currentAuth?.user.isGuest ? currentAuth.user.id : null;
      const user = await db.transaction(async (tx) => {
        const [existing] = await tx.select().from(users).where(eq5(users.googleSubject, googleSubject)).limit(1);
        if (existing) {
          if (guestUserId && guestUserId !== existing.id) {
            await tx.update(documents).set({ userId: existing.id }).where(eq5(documents.userId, guestUserId));
            await tx.update(chatSessions).set({ userId: existing.id }).where(eq5(chatSessions.userId, guestUserId));
            await tx.update(comparisonSessions).set({ userId: existing.id }).where(eq5(comparisonSessions.userId, guestUserId));
            await tx.update(questionSets).set({ userId: existing.id }).where(eq5(questionSets.userId, guestUserId));
            await tx.update(coherenceJobs).set({ userId: existing.id }).where(eq5(coherenceJobs.userId, guestUserId));
            await tx.delete(users).where(eq5(users.id, guestUserId));
          }
          const [updated] = await tx.update(users).set({ email, name, pictureUrl, updatedAt: /* @__PURE__ */ new Date() }).where(eq5(users.id, existing.id)).returning();
          return updated;
        }
        const [emailOwner] = await tx.select({ id: users.id }).from(users).where(eq5(users.email, email)).limit(1);
        if (emailOwner) throw new Error("This email is already linked to a different Google account");
        if (guestUserId) {
          await tx.update(authSessions).set({ revokedAt: /* @__PURE__ */ new Date() }).where(eq5(authSessions.userId, guestUserId));
          const [converted] = await tx.update(users).set({
            googleSubject,
            email,
            name,
            pictureUrl,
            isGuest: false,
            generatedWords: 0,
            updatedAt: /* @__PURE__ */ new Date()
          }).where(eq5(users.id, guestUserId)).returning();
          return converted;
        }
        const [created] = await tx.insert(users).values({ googleSubject, email, name, pictureUrl }).returning();
        return created;
      });
      const token = randomBytes(32).toString("base64url");
      const expiresAt = new Date(Date.now() + SESSION_DAYS * 864e5);
      await db.insert(authSessions).values({ userId: user.id, tokenHash: hash2(token), expiresAt });
      res.setHeader("Set-Cookie", [
        cookie(COOKIE, token, req, SESSION_DAYS * 86400),
        cookie(OAUTH_COOKIE, "", req, 0)
      ]);
      res.redirect(saved.returnTo);
    } catch (error) {
      next(error);
    }
  });
  app2.get("/api/auth/me", async (req, res) => {
    const existing = await loadUser(req);
    const auth = existing ?? await createEnvironmentSession(req, res);
    if (!auth) return res.status(401).json({ error: "Authentication required" });
    res.json(auth.user);
  });
  app2.post("/api/auth/logout", async (req, res) => {
    const auth = await loadUser(req);
    if (auth) await db.update(authSessions).set({ revokedAt: /* @__PURE__ */ new Date() }).where(eq5(authSessions.id, auth.sessionId));
    res.setHeader("Set-Cookie", cookie(COOKIE, "", req, 0));
    res.json({ success: true });
  });
}
async function requireAuth(req, res, next) {
  try {
    const existing = await loadUser(req);
    const auth = existing ?? await createEnvironmentSession(req, res);
    if (!auth) return res.status(401).json({ error: "Authentication required" });
    req.authUser = auth.user;
    req.authSessionId = auth.sessionId;
    runAsUser(auth.user.id, next);
  } catch (error) {
    next(error);
  }
}
var GUEST_WORD_LIMIT = 1e3;
var NON_GENERATIVE_GUEST_POSTS = [
  /^\/question-sets$/,
  /^\/documents\/create-from-text$/,
  /^\/upload$/,
  /^\/export-document$/,
  /^\/email\/send$/,
  /^\/coherence\/[^/]+\/cancel$/,
  /^\/coherence\/jobs\/[^/]+\/(?:cancel|resume)$/
];
async function enforceGuestGenerationLimit(req, res, next) {
  const isGenerativePost = req.method === "POST" && !NON_GENERATIVE_GUEST_POSTS.some((pattern) => pattern.test(req.path));
  if (!req.authUser?.isGuest || !isGenerativePost) return next();
  try {
    const [reserved] = await db.update(users).set({ generatedWords: sql2`${users.generatedWords} + ${GUEST_WORD_LIMIT}` }).where(and4(eq5(users.id, req.authUser.id), eq5(users.isGuest, true), lt2(users.generatedWords, GUEST_WORD_LIMIT))).returning({ id: users.id });
    if (!reserved) {
      return res.status(401).json({
        error: "LOGIN_REQUIRED",
        message: "Your free sample is complete. Continue with Google to keep generating."
      });
    }
    const originalSend = res.send.bind(res);
    const originalWrite = res.write.bind(res);
    let sentBodyWords = 0;
    let streamedWords = 0;
    const countWords = (body) => {
      if (Buffer.isBuffer(body)) return 0;
      const text2 = typeof body === "string" ? body : JSON.stringify(body ?? "");
      return (text2.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) ?? []).length;
    };
    res.send = (body) => {
      sentBodyWords = countWords(body);
      return originalSend(body);
    };
    res.write = (chunk, ...args) => {
      streamedWords += countWords(chunk);
      return originalWrite(chunk, ...args);
    };
    res.on("finish", () => {
      const successful = res.statusCode >= 200 && res.statusCode < 400;
      const generatedWords = successful ? Math.max(1, Math.max(sentBodyWords, streamedWords)) : 0;
      void db.update(users).set({
        generatedWords: sql2`GREATEST(0, ${users.generatedWords} - ${GUEST_WORD_LIMIT} + ${generatedWords})`
      }).where(eq5(users.id, req.authUser.id)).catch((error) => console.error("Failed to update guest generation usage", error));
    });
    next();
  } catch (error) {
    next(error);
  }
}

// server/index.ts
var app = express2();
app.use(express2.json({ limit: "250mb" }));
app.use(express2.urlencoded({ extended: false, limit: "250mb" }));
app.set("trust proxy", 1);
registerAuthRoutes(app);
app.use("/api", requireAuth, enforceGuestGenerationLimit);
app.use((req, res, next) => {
  const start = Date.now();
  const path4 = req.path;
  let capturedJsonResponse = void 0;
  const originalResJson = res.json;
  res.json = function(bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };
  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path4.startsWith("/api")) {
      let logLine = `${req.method} ${path4} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }
      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "\u2026";
      }
      log(logLine);
    }
  });
  next();
});
(async () => {
  const server = await registerRoutes(app);
  app.use((err, _req, res, _next) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";
    res.status(status).json({ message });
    console.error(err);
  });
  const isDeployment = !!process.env.REPLIT_DEPLOYMENT;
  if (process.env.NODE_ENV === "development" && !isDeployment) {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }
  const port = 5e3;
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true
  }, () => {
    log(`serving on port ${port}`);
  });
})();
