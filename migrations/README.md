# Database schema rollout

`0000_initial-schema.sql` is the versioned Drizzle baseline for creating this application's schema on a clean PostgreSQL database. It includes the durable document-coherence tables, foreign keys, runner-claim fields, and idempotency indexes.

For this Replit project, `shared/schema.ts` remains the schema source of truth:

- Development schema changes are applied with `npm run db:push`.
- Production schema changes are applied by Replit's Publish flow, which diffs development against production before the application starts.

Do not run schema mutation from the application entrypoint or production start command. Startup-time DDL can race across instances and bypass Replit's production rename/destructive-change review.