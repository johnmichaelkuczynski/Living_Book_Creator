import { neonConfig, Pool } from "@neondatabase/serverless";
import crypto from "crypto";
import ws from "ws";

neonConfig.webSocketConstructor = ws;

export interface GoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string | null;
  picture: string | null;
}

export interface GoogleUser {
  id: string;
  email: string;
  name: string | null;
  picture: string | null;
}

const connectionString = process.env.NEON_DATABASE_URL;
const pool = connectionString ? new Pool({ connectionString }) : null;
let schemaReady: Promise<void> | null = null;

function requirePool(): Pool {
  if (!pool) {
    throw new Error("Google sign-in storage is not configured");
  }
  return pool;
}

export function hashToken(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function ensureGoogleAuthSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      const db = requirePool();
      await db.query(`
        CREATE TABLE IF NOT EXISTS google_auth_users (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          google_subject TEXT NOT NULL UNIQUE,
          email TEXT NOT NULL,
          email_verified BOOLEAN NOT NULL DEFAULT FALSE,
          display_name TEXT,
          picture_url TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          last_login_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS google_oauth_transactions (
          state_hash TEXT PRIMARY KEY,
          code_verifier TEXT NOT NULL,
          nonce TEXT NOT NULL,
          redirect_path TEXT NOT NULL DEFAULT '/',
          expires_at TIMESTAMPTZ NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS google_auth_sessions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID NOT NULL REFERENCES google_auth_users(id) ON DELETE CASCADE,
          token_hash TEXT NOT NULL UNIQUE,
          expires_at TIMESTAMPTZ NOT NULL,
          revoked_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS google_auth_sessions_user_idx
          ON google_auth_sessions(user_id);
        CREATE INDEX IF NOT EXISTS google_auth_sessions_expiry_idx
          ON google_auth_sessions(expires_at);

        CREATE TABLE IF NOT EXISTS anonymous_ai_trial_usage (
          visitor_hash TEXT PRIMARY KEY,
          used INTEGER NOT NULL DEFAULT 0 CHECK (used >= 0),
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS anonymous_ai_trial_reservations (
          id TEXT PRIMARY KEY,
          visitor_hash TEXT NOT NULL REFERENCES anonymous_ai_trial_usage(visitor_hash) ON DELETE CASCADE,
          status TEXT NOT NULL DEFAULT 'reserved'
            CHECK (status IN ('reserved', 'completed', 'refunded')),
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          finalized_at TIMESTAMPTZ
        );

        CREATE INDEX IF NOT EXISTS anonymous_ai_trial_reservations_visitor_idx
          ON anonymous_ai_trial_reservations(visitor_hash);
      `);
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  return schemaReady;
}

export async function saveOAuthTransaction(
  state: string,
  codeVerifier: string,
  nonce: string,
  redirectPath: string,
): Promise<void> {
  await ensureGoogleAuthSchema();
  await requirePool().query(
    `INSERT INTO google_oauth_transactions
       (state_hash, code_verifier, nonce, redirect_path, expires_at)
     VALUES ($1, $2, $3, $4, NOW() + INTERVAL '10 minutes')`,
    [hashToken(state), codeVerifier, nonce, redirectPath],
  );
}

export async function consumeOAuthTransaction(state: string): Promise<{
  codeVerifier: string;
  nonce: string;
  redirectPath: string;
} | null> {
  await ensureGoogleAuthSchema();
  const result = await requirePool().query(
    `DELETE FROM google_oauth_transactions
     WHERE state_hash = $1 AND expires_at > NOW()
     RETURNING code_verifier, nonce, redirect_path`,
    [hashToken(state)],
  );
  const row = result.rows[0];
  return row
    ? {
        codeVerifier: row.code_verifier,
        nonce: row.nonce,
        redirectPath: row.redirect_path,
      }
    : null;
}

export async function upsertGoogleUser(profile: GoogleProfile): Promise<GoogleUser> {
  await ensureGoogleAuthSchema();
  const result = await requirePool().query(
    `INSERT INTO google_auth_users
       (google_subject, email, email_verified, display_name, picture_url)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (google_subject) DO UPDATE SET
       email = EXCLUDED.email,
       email_verified = EXCLUDED.email_verified,
       display_name = EXCLUDED.display_name,
       picture_url = EXCLUDED.picture_url,
       updated_at = NOW(),
       last_login_at = NOW()
     RETURNING id, email, display_name, picture_url`,
    [profile.sub, profile.email, profile.emailVerified, profile.name, profile.picture],
  );
  const row = result.rows[0];
  return {
    id: row.id,
    email: row.email,
    name: row.display_name,
    picture: row.picture_url,
  };
}

export async function createGoogleSession(
  userId: string,
  rawToken: string,
  expiresAt: Date,
): Promise<void> {
  await ensureGoogleAuthSchema();
  await requirePool().query(
    `INSERT INTO google_auth_sessions (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [userId, hashToken(rawToken), expiresAt],
  );
}

export async function getGoogleUserForSession(rawToken: string): Promise<GoogleUser | null> {
  await ensureGoogleAuthSchema();
  const result = await requirePool().query(
    `UPDATE google_auth_sessions AS s
     SET last_seen_at = NOW()
     FROM google_auth_users AS u
     WHERE s.token_hash = $1
       AND s.user_id = u.id
       AND s.revoked_at IS NULL
       AND s.expires_at > NOW()
     RETURNING u.id, u.email, u.display_name, u.picture_url`,
    [hashToken(rawToken)],
  );
  const row = result.rows[0];
  return row
    ? {
        id: row.id,
        email: row.email,
        name: row.display_name,
        picture: row.picture_url,
      }
    : null;
}

export async function revokeGoogleSession(rawToken: string): Promise<void> {
  await ensureGoogleAuthSchema();
  await requirePool().query(
    `UPDATE google_auth_sessions SET revoked_at = NOW()
     WHERE token_hash = $1 AND revoked_at IS NULL`,
    [hashToken(rawToken)],
  );
}

export async function reserveAnonymousAiUse(
  visitorKey: string,
  allowance: number,
  reservationId: string,
): Promise<number | null> {
  await ensureGoogleAuthSchema();
  const client = await requirePool().connect();
  const visitorHash = hashToken(visitorKey);
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `INSERT INTO anonymous_ai_trial_usage (visitor_hash, used)
       VALUES ($1, 1)
       ON CONFLICT (visitor_hash) DO UPDATE SET
         used = anonymous_ai_trial_usage.used + 1,
         updated_at = NOW()
       WHERE anonymous_ai_trial_usage.used < $2
       RETURNING used`,
      [visitorHash, allowance],
    );
    const used = result.rows[0]?.used;
    if (used === undefined) {
      await client.query("ROLLBACK");
      return null;
    }
    await client.query(
      `INSERT INTO anonymous_ai_trial_reservations (id, visitor_hash)
       VALUES ($1, $2)`,
      [reservationId, visitorHash],
    );
    await client.query("COMMIT");
    return used;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function finalizeAnonymousAiUse(
  reservationId: string,
  successful: boolean,
): Promise<void> {
  await ensureGoogleAuthSchema();
  const client = await requirePool().connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `UPDATE anonymous_ai_trial_reservations
       SET status = $2, finalized_at = NOW()
       WHERE id = $1 AND status = 'reserved'
       RETURNING visitor_hash`,
      [reservationId, successful ? "completed" : "refunded"],
    );
    const visitorHash = result.rows[0]?.visitor_hash;
    if (visitorHash && !successful) {
      await client.query(
        `UPDATE anonymous_ai_trial_usage
         SET used = GREATEST(used - 1, 0), updated_at = NOW()
         WHERE visitor_hash = $1`,
        [visitorHash],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}