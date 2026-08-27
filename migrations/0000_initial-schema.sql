CREATE TABLE "chat_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"session_id" integer NOT NULL,
	"role" text NOT NULL,
	"content" text NOT NULL,
	"timestamp" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chat_sessions" (
	"id" serial PRIMARY KEY NOT NULL,
	"document_id" integer NOT NULL,
	"user_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "coherence_artifacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"unit_id" uuid,
	"kind" text NOT NULL,
	"input_key" text,
	"content" text NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"checksum" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "coherence_job_units" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"unit_index" integer NOT NULL,
	"hierarchy_order" integer NOT NULL,
	"segment_ids" jsonb NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"prompt" text,
	"input_checksum" text NOT NULL,
	"output_artifact_id" uuid,
	"memory_applied" boolean DEFAULT false NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "coherence_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" integer NOT NULL,
	"operation" text NOT NULL,
	"provider" text DEFAULT 'openai' NOT NULL,
	"status" text DEFAULT 'planned' NOT NULL,
	"instructions" text,
	"input" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"skeleton" jsonb,
	"hierarchy" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"progress" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"final_artifact_id" uuid,
	"error" text,
	"cancel_requested" boolean DEFAULT false NOT NULL,
	"runner_token" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "comparison_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"session_id" integer NOT NULL,
	"role" text NOT NULL,
	"content" text NOT NULL,
	"timestamp" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "comparison_sessions" (
	"id" serial PRIMARY KEY NOT NULL,
	"document_a_id" integer,
	"document_b_id" integer,
	"user_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "document_chunks" (
	"id" serial PRIMARY KEY NOT NULL,
	"document_id" integer NOT NULL,
	"chunk_index" integer NOT NULL,
	"content" text NOT NULL,
	"word_count" integer NOT NULL,
	"start_position" integer NOT NULL,
	"end_position" integer NOT NULL,
	"is_modified" boolean DEFAULT false NOT NULL,
	"timestamp" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "document_segments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" integer NOT NULL,
	"segment_index" integer NOT NULL,
	"text" text NOT NULL,
	"word_count" integer NOT NULL,
	"start_offset" integer NOT NULL,
	"end_offset" integer NOT NULL,
	"checksum" text NOT NULL,
	"heading" text,
	"page_start" integer,
	"page_end" integer,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" serial PRIMARY KEY NOT NULL,
	"filename" text NOT NULL,
	"original_name" text NOT NULL,
	"file_type" text NOT NULL,
	"file_size" integer NOT NULL,
	"content" text NOT NULL,
	"is_chunked" boolean DEFAULT false NOT NULL,
	"chunk_count" integer DEFAULT 1 NOT NULL,
	"total_words" integer NOT NULL,
	"user_id" integer,
	"uploaded_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "question_sets" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer,
	"name" text NOT NULL,
	"questions" text[] NOT NULL,
	"answer_length" text DEFAULT 'medium' NOT NULL,
	"depth_level" text DEFAULT 'moderate' NOT NULL,
	"sophistication_level" text DEFAULT 'general' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tractatus_archives" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"job_type" text NOT NULL,
	"tier" integer NOT NULL,
	"tree_snapshot" jsonb NOT NULL,
	"node_count_at_snapshot" integer NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tractatus_tiers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"job_type" text NOT NULL,
	"tier" integer NOT NULL,
	"tree" jsonb NOT NULL,
	"node_count" integer DEFAULT 0 NOT NULL,
	"parent_tier_id" uuid,
	"compression_count" integer DEFAULT 0 NOT NULL,
	"last_update" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_session_id_chat_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."chat_sessions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_sessions" ADD CONSTRAINT "chat_sessions_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coherence_artifacts" ADD CONSTRAINT "coherence_artifacts_job_id_coherence_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."coherence_jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coherence_artifacts" ADD CONSTRAINT "coherence_artifacts_unit_id_coherence_job_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."coherence_job_units"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coherence_job_units" ADD CONSTRAINT "coherence_job_units_job_id_coherence_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."coherence_jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comparison_messages" ADD CONSTRAINT "comparison_messages_session_id_comparison_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."comparison_sessions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comparison_sessions" ADD CONSTRAINT "comparison_sessions_document_a_id_documents_id_fk" FOREIGN KEY ("document_a_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comparison_sessions" ADD CONSTRAINT "comparison_sessions_document_b_id_documents_id_fk" FOREIGN KEY ("document_b_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_chunks" ADD CONSTRAINT "document_chunks_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tractatus_archives" ADD CONSTRAINT "tractatus_archives_job_id_coherence_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."coherence_jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tractatus_tiers" ADD CONSTRAINT "tractatus_tiers_job_id_coherence_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."coherence_jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "coherence_artifacts_job_kind_idx" ON "coherence_artifacts" USING btree ("job_id","kind");--> statement-breakpoint
CREATE UNIQUE INDEX "coherence_artifacts_unit_kind_unique" ON "coherence_artifacts" USING btree ("unit_id","kind");--> statement-breakpoint
CREATE UNIQUE INDEX "coherence_artifacts_job_kind_input_unique" ON "coherence_artifacts" USING btree ("job_id","kind","input_key");--> statement-breakpoint
CREATE UNIQUE INDEX "coherence_job_units_job_order_index_unique" ON "coherence_job_units" USING btree ("job_id","hierarchy_order","unit_index");--> statement-breakpoint
CREATE INDEX "coherence_job_units_job_status_idx" ON "coherence_job_units" USING btree ("job_id","status");--> statement-breakpoint
CREATE INDEX "coherence_jobs_document_status_idx" ON "coherence_jobs" USING btree ("document_id","status");--> statement-breakpoint
CREATE INDEX "coherence_jobs_status_idx" ON "coherence_jobs" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "document_segments_document_index_unique" ON "document_segments" USING btree ("document_id","segment_index");--> statement-breakpoint
CREATE INDEX "document_segments_document_offset_idx" ON "document_segments" USING btree ("document_id","start_offset");--> statement-breakpoint
CREATE INDEX "tractatus_archives_job_type_created_idx" ON "tractatus_archives" USING btree ("job_id","job_type","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "tractatus_tiers_job_type_tier_unique" ON "tractatus_tiers" USING btree ("job_id","job_type","tier");