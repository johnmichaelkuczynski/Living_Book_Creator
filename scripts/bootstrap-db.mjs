import pg from "pg";
import { readFile } from "node:fs/promises";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
try {
  let client;
  for (let attempt = 0; attempt < 5; attempt++) {
    try { client = await pool.connect(); break; }
    catch (error) {
      if (attempt === 4) throw error;
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(48129371)");
    await client.query(await readFile(new URL("../schema.sql", import.meta.url), "utf8"));
    await client.query("COMMIT");
    console.log("Core database schema ready (existing tables and data preserved).");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
} catch (error) {
  console.error("Database bootstrap failed:", error.message);
  process.exitCode = 1;
} finally { await pool.end(); }
