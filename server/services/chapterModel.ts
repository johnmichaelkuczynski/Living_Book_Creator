import { Pool, neonConfig } from "@neondatabase/serverless";
import ws from "ws";
import { chat } from "./openai";

neonConfig.webSocketConstructor = ws;
const pool = process.env.NEON_DATABASE_URL ? new Pool({ connectionString: process.env.NEON_DATABASE_URL }) : null;
let initialized: Promise<unknown> | undefined;

/** A persistent shared ceiling, not an anonymous-session or caller-IP quota. */
export const chapterModel: typeof chat = async (system, prompt, options) => {
  if (!pool) throw new Error("Chapter processing storage is not configured.");
  if (!initialized) {
    initialized = pool.query(`CREATE TABLE IF NOT EXISTS chapter_model_admission (
      scope TEXT PRIMARY KEY, window_started_at TIMESTAMPTZ NOT NULL, call_count INTEGER NOT NULL
    )`).catch(error => { initialized = undefined; throw error; });
  }
  await initialized;
  const admitted = await pool.query(
    `INSERT INTO chapter_model_admission(scope,window_started_at,call_count)
     VALUES('global',now(),1)
     ON CONFLICT(scope) DO UPDATE SET
       window_started_at=CASE WHEN chapter_model_admission.window_started_at <= now()-interval '1 hour' THEN now() ELSE chapter_model_admission.window_started_at END,
       call_count=CASE WHEN chapter_model_admission.window_started_at <= now()-interval '1 hour' THEN 1 ELSE chapter_model_admission.call_count+1 END
     WHERE chapter_model_admission.window_started_at <= now()-interval '1 hour' OR chapter_model_admission.call_count < 200
     RETURNING call_count`,
  );
  if (!admitted.rowCount) throw new Error("Chapter-processing capacity is temporarily full. Please try again later.");
  return chat(system, prompt, options);
};
