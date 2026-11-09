import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from '@shared/schema';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is not set');
}

export const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000, query_timeout: 15000 });
// Keep an existing separate job database separate; a new deployment can use one database.
const jobDatabaseUrl = process.env.JOB_DATABASE_URL || process.env.NEON_DATABASE_URL;
export const jobPool = jobDatabaseUrl
  ? new Pool({ connectionString: jobDatabaseUrl, connectionTimeoutMillis: 10000, query_timeout: 120000 })
  : pool;
for (const connectionPool of Array.from(new Set([pool, jobPool]))) {
  connectionPool.on("error", error => console.error("Idle PostgreSQL connection error:", error));
}
export const db = drizzle(pool, { schema });
