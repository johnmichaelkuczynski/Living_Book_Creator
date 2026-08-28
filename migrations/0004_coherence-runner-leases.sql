ALTER TABLE "coherence_jobs" ADD COLUMN "runner_lease_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "coherence_jobs" ADD COLUMN "runner_heartbeat_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "coherence_jobs" ADD COLUMN "provider_call_key" text;--> statement-breakpoint
ALTER TABLE "coherence_jobs" ADD COLUMN "provider_call_started_at" timestamp with time zone;