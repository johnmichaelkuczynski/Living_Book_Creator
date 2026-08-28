import type { Express, NextFunction, Request, Response } from "express";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { and, eq, gt, isNull, lt, sql } from "drizzle-orm";
import {
  authSessions,
  chatSessions,
  coherenceJobs,
  comparisonSessions,
  documents,
  questionSets,
  users,
} from "@shared/schema";
import { db } from "./db";
import { runAsUser } from "./authContext";

const COOKIE = "lbc_session";
const OAUTH_COOKIE = "lbc_oauth";
const SESSION_DAYS = 30;
const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";

export type AuthUser = { id: number; email: string | null; name: string; pictureUrl: string | null; isGuest: boolean; generatedWords: number };

declare global {
  namespace Express {
    interface Request { authUser?: AuthUser; authSessionId?: string }
  }
}

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} environment variable is not set`);
  return value;
}
function hash(value: string) { return createHash("sha256").update(value).digest("hex"); }
function cookies(req: Request) {
  return Object.fromEntries((req.headers.cookie ?? "").split(";").map(v => {
    const at = v.indexOf("=");
    return at < 0 ? [v.trim(), ""] : [v.slice(0, at).trim(), v.slice(at + 1)];
  }).filter(v => v[0]).map(([k, v]) => [k, decodeURIComponent(v ?? "")]));
}
function secure(req: Request) { return req.secure || req.headers["x-forwarded-proto"] === "https" || process.env.NODE_ENV === "production"; }
function cookie(name: string, value: string, req: Request, maxAge: number) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure(req) ? "; Secure" : ""}`;
}
function origin(req: Request) {
  const proto = String(req.headers["x-forwarded-proto"] ?? req.protocol).split(",")[0].trim();
  const host = String(req.headers["x-forwarded-host"] ?? req.headers.host ?? "").split(",")[0].trim().toLowerCase();
  const hostname = host.replace(/:\d+$/, "");
  const allowed = new Set([
    "livingbookcreator.xyz",
    "www.livingbookcreator.xyz",
    "livingbookxyz-1.replit.app",
    process.env.REPLIT_DEV_DOMAIN,
    ...(process.env.REPLIT_DOMAINS ?? "").split(",").map(value => value.trim()),
    ...(process.env.NODE_ENV === "development" ? ["localhost", "127.0.0.1"] : []),
  ].filter((value): value is string => Boolean(value)));
  if (!allowed.has(hostname) || !["http", "https"].includes(proto)) throw new Error("Unrecognized application origin");
  return `${proto}://${host}`;
}
function localReturn(value: unknown) { return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") ? value : "/"; }
function signState(payload: object) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", required("SESSION_SECRET")).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}
function verifyState(value: string) {
  const [encoded, signature] = value.split(".");
  if (!encoded || !signature) throw new Error("Invalid OAuth state");
  const expected = createHmac("sha256", required("SESSION_SECRET")).update(encoded).digest();
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new Error("Invalid OAuth state");
  const payload = JSON.parse(Buffer.from(encoded, "base64url").toString()) as { state: string; nonce: string; verifier: string; returnTo: string; expires: number };
  if (payload.expires < Date.now()) throw new Error("OAuth request expired");
  return payload;
}
async function loadUser(req: Request): Promise<{ user: AuthUser; sessionId: string } | null> {
  const token = cookies(req)[COOKIE];
  if (!token) return null;
  const [row] = await db.select({
    sessionId: authSessions.id, id: users.id, email: users.email, name: users.name, pictureUrl: users.pictureUrl,
    isGuest: users.isGuest, generatedWords: users.generatedWords,
  }).from(authSessions).innerJoin(users, eq(users.id, authSessions.userId)).where(and(
    eq(authSessions.tokenHash, hash(token)), gt(authSessions.expiresAt, new Date()), isNull(authSessions.revokedAt),
  )).limit(1);
  return row ? { sessionId: row.sessionId, user: { id: row.id, email: row.email, name: row.name, pictureUrl: row.pictureUrl, isGuest: row.isGuest, generatedWords: row.generatedWords } } : null;
}

async function issueSession(user: typeof users.$inferSelect, req: Request, res: Response) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
  const [session] = await db.insert(authSessions).values({ userId: user.id, tokenHash: hash(token), expiresAt }).returning({ id: authSessions.id });
  res.append("Set-Cookie", cookie(COOKIE, token, req, SESSION_DAYS * 86400));
  return { sessionId: session.id, user: { id: user.id, email: user.email, name: user.name, pictureUrl: user.pictureUrl, isGuest: user.isGuest, generatedWords: user.generatedWords } satisfies AuthUser };
}

async function createGuest(req: Request, res: Response) {
  const [user] = await db.insert(users).values({ name: "Guest", isGuest: true }).returning();
  return issueSession(user, req, res);
}

async function createDevelopmentOwner(req: Request, res: Response) {
  const [user] = await db.insert(users).values({
    googleSubject: "development-owner",
    name: "Development Owner",
    isGuest: false,
  }).onConflictDoUpdate({
    target: users.googleSubject,
    set: { name: "Development Owner", isGuest: false, updatedAt: new Date() },
  }).returning();
  return issueSession(user, req, res);
}

function guestAccessAllowed() {
  return process.env.NODE_ENV === "production" || Boolean(process.env.REPLIT_DEPLOYMENT);
}

function developmentAccess() {
  return process.env.NODE_ENV === "development" && !process.env.REPLIT_DEPLOYMENT;
}

async function createEnvironmentSession(req: Request, res: Response) {
  if (developmentAccess()) return createDevelopmentOwner(req, res);
  if (guestAccessAllowed()) return createGuest(req, res);
  return null;
}

export function registerAuthRoutes(app: Express) {
  app.get("/api/auth/google", (req, res) => {
    const state = randomBytes(24).toString("base64url");
    const nonce = randomBytes(24).toString("base64url");
    const verifier = randomBytes(32).toString("base64url");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const returnTo = localReturn(req.query.returnTo);
    res.setHeader("Set-Cookie", cookie(OAUTH_COOKIE, signState({ state, nonce, verifier, returnTo, expires: Date.now() + 10 * 60_000 }), req, 600));
    const callback = `${origin(req)}/api/auth/google/callback`;
    const params = new URLSearchParams({ client_id: required("GOOGLE_CLIENT_ID"), redirect_uri: callback, response_type: "code", scope: "openid email profile", state, nonce, code_challenge: challenge, code_challenge_method: "S256", prompt: "select_account" });
    res.redirect(`${GOOGLE_AUTH}?${params}`);
  });

  app.get("/api/auth/google/callback", async (req, res, next) => {
    try {
      const saved = verifyState(cookies(req)[OAUTH_COOKIE] ?? "");
      if (typeof req.query.state !== "string" || req.query.state !== saved.state || typeof req.query.code !== "string") throw new Error("Invalid OAuth callback");
      const callback = `${origin(req)}/api/auth/google/callback`;
      const tokenResponse = await fetch(GOOGLE_TOKEN, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code: req.query.code, client_id: required("GOOGLE_CLIENT_ID"), client_secret: required("GOOGLE_CLIENT_SECRET"), redirect_uri: callback, grant_type: "authorization_code", code_verifier: saved.verifier }) });
      if (!tokenResponse.ok) throw new Error("Google token exchange failed");
      const tokens = await tokenResponse.json() as { id_token?: string };
      if (!tokens.id_token) throw new Error("Google did not return an identity token");
      const ticket = await new OAuth2Client(required("GOOGLE_CLIENT_ID")).verifyIdToken({ idToken: tokens.id_token, audience: required("GOOGLE_CLIENT_ID") });
      const profile = ticket.getPayload();
      if (!profile?.sub || !profile.email || profile.email_verified !== true || profile.nonce !== saved.nonce) throw new Error("Google identity could not be verified");
      const googleSubject = profile.sub;
      const email = profile.email;
      const name = profile.name ?? email;
      const pictureUrl = profile.picture ?? null;
      const currentAuth = await loadUser(req);
      const guestUserId = currentAuth?.user.isGuest ? currentAuth.user.id : null;
      const user = await db.transaction(async tx => {
        const [existing] = await tx.select().from(users).where(eq(users.googleSubject, googleSubject)).limit(1);
        if (existing) {
          if (guestUserId && guestUserId !== existing.id) {
            await tx.update(documents).set({ userId: existing.id }).where(eq(documents.userId, guestUserId));
            await tx.update(chatSessions).set({ userId: existing.id }).where(eq(chatSessions.userId, guestUserId));
            await tx.update(comparisonSessions).set({ userId: existing.id }).where(eq(comparisonSessions.userId, guestUserId));
            await tx.update(questionSets).set({ userId: existing.id }).where(eq(questionSets.userId, guestUserId));
            await tx.update(coherenceJobs).set({ userId: existing.id }).where(eq(coherenceJobs.userId, guestUserId));
            await tx.delete(users).where(eq(users.id, guestUserId));
          }
          const [updated] = await tx.update(users).set({ email, name, pictureUrl, updatedAt: new Date() }).where(eq(users.id, existing.id)).returning();
          return updated;
        }
        const [emailOwner] = await tx.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
        if (emailOwner) throw new Error("This email is already linked to a different Google account");
        if (guestUserId) {
          await tx.update(authSessions).set({ revokedAt: new Date() }).where(eq(authSessions.userId, guestUserId));
          const [converted] = await tx.update(users).set({
            googleSubject,
            email,
            name,
            pictureUrl,
            isGuest: false,
            generatedWords: 0,
            updatedAt: new Date(),
          }).where(eq(users.id, guestUserId)).returning();
          return converted;
        }
        const [created] = await tx.insert(users).values({ googleSubject, email, name, pictureUrl }).returning();
        return created;
      });
      const token = randomBytes(32).toString("base64url");
      const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
      await db.insert(authSessions).values({ userId: user.id, tokenHash: hash(token), expiresAt });
      res.setHeader("Set-Cookie", [
        cookie(COOKIE, token, req, SESSION_DAYS * 86400),
        cookie(OAUTH_COOKIE, "", req, 0),
      ]);
      res.redirect(saved.returnTo);
    } catch (error) { next(error); }
  });

  app.get("/api/auth/me", async (req, res) => {
    const existing = await loadUser(req);
    const auth = existing ?? await createEnvironmentSession(req, res);
    if (!auth) return res.status(401).json({ error: "Authentication required" });
    res.json(auth.user);
  });
  app.post("/api/auth/logout", async (req, res) => {
    const auth = await loadUser(req);
    if (auth) await db.update(authSessions).set({ revokedAt: new Date() }).where(eq(authSessions.id, auth.sessionId));
    res.setHeader("Set-Cookie", cookie(COOKIE, "", req, 0));
    res.json({ success: true });
  });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const existing = await loadUser(req);
    const auth = existing ?? await createEnvironmentSession(req, res);
    if (!auth) return res.status(401).json({ error: "Authentication required" });
    req.authUser = auth.user;
    req.authSessionId = auth.sessionId;
    runAsUser(auth.user.id, next);
  } catch (error) { next(error); }
}

const GUEST_WORD_LIMIT = 1000;
const NON_GENERATIVE_GUEST_POSTS = [
  /^\/question-sets$/,
  /^\/documents\/create-from-text$/,
  /^\/upload$/,
  /^\/export-document$/,
  /^\/email\/send$/,
  /^\/coherence\/[^/]+\/cancel$/,
  /^\/coherence\/jobs\/[^/]+\/(?:cancel|resume)$/,
];

export async function enforceGuestGenerationLimit(req: Request, res: Response, next: NextFunction) {
  const isGenerativePost = req.method === "POST" && !NON_GENERATIVE_GUEST_POSTS.some(pattern => pattern.test(req.path));
  if (!req.authUser?.isGuest || !isGenerativePost) return next();
  try {
    const [reserved] = await db.update(users)
      .set({ generatedWords: sql`${users.generatedWords} + ${GUEST_WORD_LIMIT}` })
      .where(and(eq(users.id, req.authUser.id), eq(users.isGuest, true), lt(users.generatedWords, GUEST_WORD_LIMIT)))
      .returning({ id: users.id });
    if (!reserved) {
      return res.status(401).json({
        error: "LOGIN_REQUIRED",
        message: "Your free sample is complete. Continue with Google to keep generating.",
      });
    }
    const originalSend = res.send.bind(res);
    const originalWrite = res.write.bind(res);
    let sentBodyWords = 0;
    let streamedWords = 0;
    const countWords = (body: unknown) => {
      if (Buffer.isBuffer(body)) return 0;
      const text = typeof body === "string" ? body : JSON.stringify(body ?? "");
      return (text.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) ?? []).length;
    };
    res.send = ((body: unknown) => {
      sentBodyWords = countWords(body);
      return originalSend(body);
    }) as typeof res.send;
    res.write = ((chunk: unknown, ...args: unknown[]) => {
      streamedWords += countWords(chunk);
      return originalWrite(chunk as any, ...(args as any[]));
    }) as typeof res.write;
    res.on("finish", () => {
      const successful = res.statusCode >= 200 && res.statusCode < 400;
      const generatedWords = successful
        ? Math.max(1, Math.max(sentBodyWords, streamedWords))
        : 0;
      void db.update(users).set({
        generatedWords: sql`GREATEST(0, ${users.generatedWords} - ${GUEST_WORD_LIMIT} + ${generatedWords})`,
      }).where(eq(users.id, req.authUser!.id)).catch(error => console.error("Failed to update guest generation usage", error));
    });
    next();
  } catch (error) { next(error); }
}