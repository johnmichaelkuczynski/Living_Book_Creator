import type { Express, Request, RequestHandler, Response } from "express";
import crypto from "crypto";
import { authStorage } from "./storage";

// ---------------------------------------------------------------------------
// Direct Google OAuth 2.0 (authorization-code flow) — no third-party auth
// service. Sessions are HMAC-signed httpOnly cookies (SESSION_SECRET).
// ---------------------------------------------------------------------------

const SESSION_COOKIE = "lbc_session";
const STATE_COOKIE = "lbc_oauth_state";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export interface SessionUser {
  uid: string;
  email: string;
  name: string | null;
  exp: number;
}

function requireEnv(name: string): string {
  // Strip ordinary and non-breaking whitespace — pasted secrets often carry
  // an invisible leading \u00A0 which Google rejects as invalid_client.
  const v = process.env[name]?.replace(/^[\s\u00A0\u200B]+|[\s\u00A0\u200B]+$/g, "");
  if (!v) throw new Error(`${name} is not set. Add it in the Secrets panel.`);
  return v;
}

function b64url(buf: Buffer): string {
  return buf.toString("base64url");
}

function sign(payload: string, secret: string): string {
  return b64url(crypto.createHmac("sha256", secret).update(payload).digest());
}

function encodeSession(user: SessionUser): string {
  const secret = requireEnv("SESSION_SECRET");
  const payload = b64url(Buffer.from(JSON.stringify(user), "utf8"));
  return `${payload}.${sign(payload, secret)}`;
}

function decodeSession(token: string | undefined): SessionUser | null {
  if (!token) return null;
  let secret: string;
  try {
    secret = requireEnv("SESSION_SECRET");
  } catch {
    return null;
  }
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = sign(payload, secret);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const user = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SessionUser;
    if (!user?.uid || !user?.email) return null;
    if (typeof user.exp !== "number" || user.exp < Date.now()) return null;
    return user;
  } catch {
    return null;
  }
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

// Forwarded headers can be comma-separated chains behind multiple proxies;
// always take the first (client-facing) value.
function firstForwarded(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return null;
  const first = raw.split(",")[0].trim();
  return first || null;
}

function isSecure(req: Request): boolean {
  const proto = firstForwarded(req.headers["x-forwarded-proto"]) || req.protocol;
  return proto === "https";
}

function setCookie(
  res: Response,
  name: string,
  value: string,
  opts: { maxAgeMs: number; secure: boolean }
): void {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.floor(opts.maxAgeMs / 1000)}`,
  ];
  if (opts.secure) parts.push("Secure");
  res.append("Set-Cookie", parts.join("; "));
}

function clearCookie(res: Response, name: string, secure: boolean): void {
  const parts = [`${name}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (secure) parts.push("Secure");
  res.append("Set-Cookie", parts.join("; "));
}

function callbackUrl(req: Request): string {
  const host =
    firstForwarded(req.headers["x-forwarded-host"]) || req.headers.host || "";
  const proto = isSecure(req) || !host.startsWith("localhost") ? "https" : "http";
  return `${proto}://${host}/api/auth/google/callback`;
}

export function getSessionUser(req: Request): SessionUser | null {
  return decodeSession(parseCookies(req)[SESSION_COOKIE]);
}

export const isAuthenticated: RequestHandler = (req, res, next) => {
  const user = getSessionUser(req);
  if (!user) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  (req as any).authUser = user;
  next();
};

export async function setupAuth(app: Express): Promise<void> {
  // Fail fast at boot if credentials are missing so the problem is obvious.
  for (const key of ["GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET", "SESSION_SECRET"]) {
    if (!process.env[key]) {
      console.error(`[auth] MISSING SECRET: ${key} — Google login will not work until it is set.`);
    }
  }

  // Click 1: send the visitor straight to Google's account chooser.
  app.get("/api/auth/google", (req, res) => {
    try {
      const clientId = requireEnv("GOOGLE_OAUTH_CLIENT_ID");
      const state = crypto.randomBytes(16).toString("hex");
      setCookie(res, STATE_COOKIE, state, { maxAgeMs: 10 * 60 * 1000, secure: isSecure(req) });

      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: callbackUrl(req),
        response_type: "code",
        scope: "openid email profile",
        prompt: "select_account",
        state,
      });
      res.redirect(302, `https://accounts.google.com/o/oauth2/v2/auth?${params}`);
    } catch (err) {
      console.error("[auth] /api/auth/google error:", err);
      res.status(500).send("Google login is not configured yet.");
    }
  });

  // Click 2 lands here: exchange the code, verify the user with Google,
  // upsert the account, record a login event, set the session, go home.
  app.get("/api/auth/google/callback", async (req, res) => {
    const secure = isSecure(req);
    try {
      const { code, state, error } = req.query as Record<string, string | undefined>;
      if (error) {
        console.error("[auth] Google returned error:", error);
        return res.redirect("/?auth_error=" + encodeURIComponent(error));
      }
      const cookies = parseCookies(req);
      if (!state || !cookies[STATE_COOKIE] || state !== cookies[STATE_COOKIE]) {
        return res.status(400).send("Invalid login state. Please try signing in again.");
      }
      clearCookie(res, STATE_COOKIE, secure);
      if (!code) return res.status(400).send("Missing authorization code.");

      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: requireEnv("GOOGLE_OAUTH_CLIENT_ID"),
          client_secret: requireEnv("GOOGLE_OAUTH_CLIENT_SECRET"),
          redirect_uri: callbackUrl(req),
          grant_type: "authorization_code",
        }),
      });
      if (!tokenRes.ok) {
        const body = await tokenRes.text();
        console.error("[auth] Token exchange failed:", tokenRes.status, body);
        return res
          .status(502)
          .send(
            "Google sign-in failed (token exchange). Most likely the callback URL is not registered in Google Cloud Console."
          );
      }
      const tokens = (await tokenRes.json()) as { access_token?: string };
      if (!tokens.access_token) {
        return res.status(502).send("Google sign-in failed (no access token).");
      }

      // Fetch the verified identity directly from Google over TLS.
      const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      });
      if (!infoRes.ok) {
        console.error("[auth] userinfo failed:", infoRes.status, await infoRes.text());
        return res.status(502).send("Google sign-in failed (identity lookup).");
      }
      const info = (await infoRes.json()) as {
        sub: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
        given_name?: string;
        family_name?: string;
        picture?: string;
      };
      if (!info.sub || !info.email) {
        return res.status(502).send("Google did not return an email for this account.");
      }
      // Admin access is email-based, so only accept Google-verified emails.
      if (info.email_verified === false) {
        return res.status(403).send("This Google account's email address is not verified.");
      }

      const userId = `google:${info.sub}`;
      const name = info.name || [info.given_name, info.family_name].filter(Boolean).join(" ") || null;

      await authStorage.upsertUser({
        id: userId,
        email: info.email,
        firstName: info.given_name ?? null,
        lastName: info.family_name ?? null,
        profileImageUrl: info.picture ?? null,
      });

      // Login event for the admin graphs (every successful callback).
      try {
        await authStorage.recordLogin(userId, info.email, name);
      } catch (err) {
        console.error("[auth] Failed to record login event:", err);
      }

      const session: SessionUser = {
        uid: userId,
        email: info.email,
        name,
        exp: Date.now() + SESSION_TTL_MS,
      };
      setCookie(res, SESSION_COOKIE, encodeSession(session), {
        maxAgeMs: SESSION_TTL_MS,
        secure,
      });
      res.redirect("/");
    } catch (err) {
      console.error("[auth] Callback error:", err);
      res.status(500).send("Sign-in failed. Please try again.");
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    clearCookie(res, SESSION_COOKIE, isSecure(req));
    res.redirect(303, "/");
  });

  app.get("/api/auth/me", (req, res) => {
    const user = getSessionUser(req);
    if (!user) return res.status(401).json({ message: "Unauthorized" });
    res.json({ id: user.uid, email: user.email, name: user.name });
  });
}
