import type { Express, Request, Response } from "express";
import crypto from "crypto";
import {
  consumeOAuthTransaction,
  createGoogleSession,
  getGoogleUserForSession,
  revokeGoogleSession,
  saveOAuthTransaction,
  upsertGoogleUser,
  type GoogleProfile,
} from "./googleAuthStore";

const SESSION_COOKIE = "zhi_google_session";
const OAUTH_COOKIE = "zhi_google_oauth";
const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_TOKEN_INFO_URL = "https://oauth2.googleapis.com/tokeninfo";

function randomUrlSafe(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  return Object.fromEntries(
    header.split(";").map((part) => {
      const index = part.indexOf("=");
      const key = index >= 0 ? part.slice(0, index).trim() : part.trim();
      const value = index >= 0 ? part.slice(index + 1).trim() : "";
      return [key, decodeURIComponent(value)];
    }),
  );
}

function isSecureRequest(req: Request): boolean {
  const forwarded = req.headers["x-forwarded-proto"];
  return req.secure || forwarded === "https";
}

function cookieOptions(req: Request, maxAgeSeconds: number): string {
  return [
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
    isSecureRequest(req) ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}

function setCookie(res: Response, req: Request, name: string, value: string, maxAgeSeconds: number): void {
  res.append("Set-Cookie", `${name}=${encodeURIComponent(value)}; ${cookieOptions(req, maxAgeSeconds)}`);
}

function clearCookie(res: Response, req: Request, name: string): void {
  res.append("Set-Cookie", `${name}=; ${cookieOptions(req, 0)}`);
}

function requestOrigin(req: Request): string {
  const proto = (req.headers["x-forwarded-proto"] as string | undefined) || req.protocol;
  const host = (req.headers["x-forwarded-host"] as string | undefined) || req.headers.host;
  if (!host) throw new Error("Request host is unavailable");
  return `${proto}://${host}`;
}

function safeRedirectPath(value: unknown): string {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : "/";
}

function timingSafeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function authConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.NEON_DATABASE_URL,
  );
}

async function verifyGoogleIdToken(idToken: string, nonce: string): Promise<GoogleProfile> {
  const response = await fetch(
    `${GOOGLE_TOKEN_INFO_URL}?id_token=${encodeURIComponent(idToken)}`,
    { signal: AbortSignal.timeout(10_000) },
  );
  if (!response.ok) throw new Error("Google identity verification failed");

  const payload = (await response.json()) as Record<string, unknown>;
  if (
    payload.aud !== process.env.GOOGLE_CLIENT_ID ||
    payload.iss !== "https://accounts.google.com" ||
    payload.nonce !== nonce ||
    typeof payload.sub !== "string" ||
    typeof payload.email !== "string" ||
    payload.email_verified !== "true"
  ) {
    throw new Error("Google identity verification failed");
  }

  return {
    sub: payload.sub,
    email: payload.email,
    emailVerified: true,
    name: typeof payload.name === "string" ? payload.name : null,
    picture: typeof payload.picture === "string" ? payload.picture : null,
  };
}

export function registerGoogleAuthRoutes(app: Express): void {
  app.get("/api/auth/google", async (req, res) => {
    try {
      if (!authConfigured()) {
        return res.redirect(`${safeRedirectPath(req.query.returnTo)}?auth=unavailable`);
      }

      const state = randomUrlSafe();
      const nonce = randomUrlSafe();
      const codeVerifier = randomUrlSafe(64);
      const codeChallenge = crypto.createHash("sha256").update(codeVerifier).digest("base64url");
      const redirectPath = safeRedirectPath(req.query.returnTo);
      const redirectUri = `${requestOrigin(req)}/api/auth/google/callback`;

      await saveOAuthTransaction(state, codeVerifier, nonce, redirectPath);
      setCookie(res, req, OAUTH_COOKIE, state, 10 * 60);

      const parameters = new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID!,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "openid email profile",
        state,
        nonce,
        code_challenge: codeChallenge,
        code_challenge_method: "S256",
        prompt: "select_account",
      });
      res.redirect(`${GOOGLE_AUTH_URL}?${parameters.toString()}`);
    } catch (error) {
      console.error("Google authorization start failed:", error);
      res.redirect(`${safeRedirectPath(req.query.returnTo)}?auth=failed`);
    }
  });

  app.get("/api/auth/google/callback", async (req, res) => {
    const fallbackPath = "/";
    try {
      const state = typeof req.query.state === "string" ? req.query.state : "";
      const code = typeof req.query.code === "string" ? req.query.code : "";
      const cookieState = parseCookies(req)[OAUTH_COOKIE] || "";
      clearCookie(res, req, OAUTH_COOKIE);

      if (!state || !code || !cookieState || !timingSafeEqual(state, cookieState)) {
        return res.redirect(`${fallbackPath}?auth=failed`);
      }

      const transaction = await consumeOAuthTransaction(state);
      if (!transaction) return res.redirect(`${fallbackPath}?auth=expired`);

      const redirectUri = `${requestOrigin(req)}/api/auth/google/callback`;
      const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: process.env.GOOGLE_CLIENT_ID!,
          client_secret: process.env.GOOGLE_CLIENT_SECRET!,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
          code_verifier: transaction.codeVerifier,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!tokenResponse.ok) throw new Error("Google token exchange failed");
      const tokens = (await tokenResponse.json()) as { id_token?: string };
      if (!tokens.id_token) throw new Error("Google did not return an identity token");

      const profile = await verifyGoogleIdToken(tokens.id_token, transaction.nonce);
      const user = await upsertGoogleUser(profile);
      const sessionToken = randomUrlSafe(48);
      const lifetimeDays = process.env.NODE_ENV === "development" ? 3650 : 30;
      const expiresAt = new Date(Date.now() + lifetimeDays * 24 * 60 * 60 * 1000);
      await createGoogleSession(user.id, sessionToken, expiresAt);
      setCookie(res, req, SESSION_COOKIE, sessionToken, lifetimeDays * 24 * 60 * 60);
      res.redirect(`${transaction.redirectPath}?auth=success`);
    } catch (error) {
      console.error("Google authorization callback failed:", error);
      res.redirect(`${fallbackPath}?auth=failed`);
    }
  });

  app.get("/api/auth/session", async (req, res) => {
    try {
      const token = parseCookies(req)[SESSION_COOKIE];
      const user = token ? await getGoogleUserForSession(token) : null;
      res.setHeader("Cache-Control", "no-store");
      res.json({
        authenticated: Boolean(user),
        user,
        loginAvailable: authConfigured(),
        accessAllowed: true,
      });
    } catch (error) {
      console.error("Google session lookup failed:", error);
      res.status(503).json({
        authenticated: false,
        user: null,
        loginAvailable: false,
        accessAllowed: true,
      });
    }
  });

  app.post("/api/auth/logout", async (req, res) => {
    try {
      const token = parseCookies(req)[SESSION_COOKIE];
      if (token) await revokeGoogleSession(token);
    } catch (error) {
      console.error("Google logout failed:", error);
    } finally {
      clearCookie(res, req, SESSION_COOKIE);
      res.json({ success: true, accessAllowed: true });
    }
  });
}