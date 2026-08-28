import { pgTable, text, serial, integer, boolean, timestamp, uuid, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  googleSubject: text("google_subject"),
  email: text("email"),
  name: text("name").notNull(),
  pictureUrl: text("picture_url"),
  isGuest: boolean("is_guest").default(false).notNull(),
  generatedWords: integer("generated_words").default(0).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("users_google_subject_unique").on(table.googleSubject),
  uniqueIndex("users_email_unique").on(table.email),
]);

export const authSessions = pgTable("auth_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("auth_sessions_token_hash_unique").on(table.tokenHash),
  index("auth_sessions_user_expiry_idx").on(table.userId, table.expiresAt),
]);

export const documents = pgTable("documents", {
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
  uploadedAt: timestamp("uploaded_at").defaultNow().notNull(),
});

export const documentChunks = pgTable("document_chunks", {
  id: serial("id").primaryKey(),
  documentId: integer("document_id").references(() => documents.id, { onDelete: "cascade" }).notNull(),
  chunkIndex: integer("chunk_index").notNull(),
  content: text("content").notNull(),
  wordCount: integer("word_count").notNull(),
  startPosition: integer("start_position").notNull(),
  endPosition: integer("end_position").notNull(),
  isModified: boolean("is_modified").default(false).notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
});

export const chatSessions = pgTable("chat_sessions", {
  id: serial("id").primaryKey(),
  documentId: integer("document_id").references(() => documents.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const comparisonSessions = pgTable("comparison_sessions", {
  id: serial("id").primaryKey(),
  documentAId: integer("document_a_id").references(() => documents.id),
  documentBId: integer("document_b_id").references(() => documents.id),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const comparisonMessages = pgTable("comparison_messages", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").references(() => comparisonSessions.id, { onDelete: "cascade" }).notNull(),
  role: text("role").notNull(), // 'user' or 'assistant'
  content: text("content").notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
});

export const chatMessages = pgTable("chat_messages", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").references(() => chatSessions.id, { onDelete: "cascade" }).notNull(),
  role: text("role").notNull(), // 'user' or 'assistant'
  content: text("content").notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
});

export const insertDocumentSchema = createInsertSchema(documents).omit({
  id: true,
  uploadedAt: true,
  isChunked: true,
  chunkCount: true,
  userId: true,
});

export const insertChatSessionSchema = createInsertSchema(chatSessions).omit({
  id: true,
  createdAt: true,
  userId: true,
});

export const insertChatMessageSchema = createInsertSchema(chatMessages).omit({
  id: true,
  timestamp: true,
});

export const insertComparisonSessionSchema = createInsertSchema(comparisonSessions).omit({
  id: true,
  createdAt: true,
  userId: true,
});

export const insertComparisonMessageSchema = createInsertSchema(comparisonMessages).omit({
  id: true,
  timestamp: true,
});

export const insertDocumentChunkSchema = createInsertSchema(documentChunks).omit({
  id: true,
  timestamp: true,
});

export type InsertDocument = z.infer<typeof insertDocumentSchema>;
export type Document = typeof documents.$inferSelect;
export type InsertDocumentChunk = z.infer<typeof insertDocumentChunkSchema>;
export type DocumentChunk = typeof documentChunks.$inferSelect;
export type InsertChatSession = z.infer<typeof insertChatSessionSchema>;
export type ChatSession = typeof chatSessions.$inferSelect;
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;
export type ChatMessage = typeof chatMessages.$inferSelect;
export type InsertComparisonSession = z.infer<typeof insertComparisonSessionSchema>;
export type ComparisonSession = typeof comparisonSessions.$inferSelect;
export type InsertComparisonMessage = z.infer<typeof insertComparisonMessageSchema>;
export type ComparisonMessage = typeof comparisonMessages.$inferSelect;

export const questionSets = pgTable("question_sets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  questions: text("questions").array().notNull(),
  answerLength: text("answer_length").default('medium').notNull(), // 'brief', 'medium', 'detailed'
  depthLevel: text("depth_level").default('moderate').notNull(), // 'surface', 'moderate', 'deep'
  sophisticationLevel: text("sophistication_level").default('general').notNull(), // 'general', 'academic', 'expert'
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertQuestionSetSchema = createInsertSchema(questionSets).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  userId: true,
});

export type InsertQuestionSet = z.infer<typeof insertQuestionSetSchema>;
export type QuestionSet = typeof questionSets.$inferSelect;

// Segment ownership is inherited from the parent document and enforced by the
// authenticated document lookup before segment access.
export const documentSegments = pgTable("document_segments", {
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
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("document_segments_document_index_unique").on(table.documentId, table.segmentIndex),
  index("document_segments_document_offset_idx").on(table.documentId, table.startOffset),
]);

export const coherenceJobs = pgTable("coherence_jobs", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  documentId: integer("document_id").notNull(),
  operation: text("operation").notNull(),
  provider: text("provider").notNull().default("openai"),
  status: text("status").notNull().default("planned"),
  instructions: text("instructions"),
  input: jsonb("input").$type<Record<string, unknown>>().default({}).notNull(),
  skeleton: jsonb("skeleton").$type<Record<string, unknown>>(),
  hierarchy: jsonb("hierarchy").$type<Record<string, unknown>>().default({}).notNull(),
  progress: jsonb("progress").$type<Record<string, unknown>>().default({}).notNull(),
  finalArtifactId: uuid("final_artifact_id"),
  error: text("error"),
  cancelRequested: boolean("cancel_requested").notNull().default(false),
  runnerToken: uuid("runner_token"),
  runnerLeaseExpiresAt: timestamp("runner_lease_expires_at", { withTimezone: true }),
  runnerHeartbeatAt: timestamp("runner_heartbeat_at", { withTimezone: true }),
  providerCallKey: text("provider_call_key"),
  providerCallStartedAt: timestamp("provider_call_started_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("coherence_jobs_document_status_idx").on(table.documentId, table.status),
  index("coherence_jobs_status_idx").on(table.status),
]);

export const coherenceJobUnits = pgTable("coherence_job_units", {
  id: uuid("id").defaultRandom().primaryKey(),
  jobId: uuid("job_id").notNull().references(() => coherenceJobs.id, { onDelete: "cascade" }),
  unitIndex: integer("unit_index").notNull(),
  order: integer("hierarchy_order").notNull(),
  segmentIds: jsonb("segment_ids").$type<string[]>().notNull(),
  status: text("status").notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  prompt: text("prompt"),
  inputChecksum: text("input_checksum").notNull(),
  outputArtifactId: uuid("output_artifact_id"),
  memoryApplied: boolean("memory_applied").notNull().default(false),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("coherence_job_units_job_order_index_unique").on(table.jobId, table.order, table.unitIndex),
  index("coherence_job_units_job_status_idx").on(table.jobId, table.status),
]);

export const coherenceArtifacts = pgTable("coherence_artifacts", {
  id: uuid("id").defaultRandom().primaryKey(),
  jobId: uuid("job_id").notNull().references(() => coherenceJobs.id, { onDelete: "cascade" }),
  unitId: uuid("unit_id").references(() => coherenceJobUnits.id, { onDelete: "set null" }),
  kind: text("kind").notNull(),
  inputKey: text("input_key"),
  content: text("content").notNull(),
  data: jsonb("data").$type<Record<string, unknown>>().default({}).notNull(),
  checksum: text("checksum").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("coherence_artifacts_job_kind_idx").on(table.jobId, table.kind),
  uniqueIndex("coherence_artifacts_unit_kind_unique").on(table.unitId, table.kind),
  uniqueIndex("coherence_artifacts_job_kind_input_unique").on(table.jobId, table.kind, table.inputKey),
]);

export const tractatusTiers = pgTable("tractatus_tiers", {
  id: uuid("id").defaultRandom().primaryKey(),
  jobId: uuid("job_id").notNull().references(() => coherenceJobs.id, { onDelete: "cascade" }),
  jobType: text("job_type").notNull(),
  tier: integer("tier").notNull(),
  tree: jsonb("tree").$type<Record<string, string>>().notNull(),
  nodeCount: integer("node_count").notNull().default(0),
  parentTierId: uuid("parent_tier_id"),
  compressionCount: integer("compression_count").notNull().default(0),
  lastUpdate: timestamp("last_update", { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("tractatus_tiers_job_type_tier_unique").on(table.jobId, table.jobType, table.tier)]);

export const tractatusArchives = pgTable("tractatus_archives", {
  id: uuid("id").defaultRandom().primaryKey(),
  jobId: uuid("job_id").notNull().references(() => coherenceJobs.id, { onDelete: "cascade" }),
  jobType: text("job_type").notNull(),
  tier: integer("tier").notNull(),
  treeSnapshot: jsonb("tree_snapshot").$type<Record<string, string>>().notNull(),
  nodeCountAtSnapshot: integer("node_count_at_snapshot").notNull(),
  reason: text("reason").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("tractatus_archives_job_type_created_idx").on(table.jobId, table.jobType, table.createdAt)]);

export type DocumentSegment = typeof documentSegments.$inferSelect;
export type CoherenceJob = typeof coherenceJobs.$inferSelect;
export type CoherenceJobUnit = typeof coherenceJobUnits.$inferSelect;
export type CoherenceArtifact = typeof coherenceArtifacts.$inferSelect;
