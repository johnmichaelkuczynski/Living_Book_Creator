// Clerk authentication — Replit-managed whitelabel instance (per-app credentials).
// CLERK_SECRET_KEY / CLERK_PUBLISHABLE_KEY / VITE_CLERK_PUBLISHABLE_KEY are set by
// the managed setup and are swapped to production credentials automatically at publish.
// Frontend API traffic is proxied through this server at /api/__clerk so login
// works on every domain (dev, .replit.app, custom domains).
import { clerkMiddleware, getAuth, createClerkClient, type ClerkClient } from "@clerk/express";
import { publishableKeyFromHost } from "@clerk/shared/keys";
import type { Express, Request, RequestHandler, Response } from "express";

const PROXY_PATH = "/api/__clerk";

let clerkClient: ClerkClient | null = null;

function fapiFromPublishableKey(pk: string): string | null {
  try {
    const host = Buffer.from(pk.split("_")[2] ?? "", "base64").toString().replace(/\$$/, "");
    return host || null;
  } catch {
    return null;
  }
}

// Where the proxy forwards Frontend API requests.
// Dev instances have a dedicated *.clerk.accounts.dev host; production
// instances are served through Clerk's shared frontend-api host.
function proxyTarget(): string {
  const pk = process.env.CLERK_PUBLISHABLE_KEY || "";
  const host = fapiFromPublishableKey(pk);
  if (host && host.endsWith(".clerk.accounts.dev")) return host;
  return "frontend-api.clerk.dev";
}

function readRawBody(req: Request): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

// Google-only enforcement (Rule 3): every production auth request flows
// through this proxy, so reject any attempt to start or advance a
// sign-in/sign-up with a non-Google strategy (password, email code, etc.).
function violatesGoogleOnly(method: string, path: string, body: Buffer): boolean {
  if (method !== "POST" && method !== "PATCH") return false;
  if (!/^\/v1\/client\/sign_(ins|ups)/.test(path)) return false;
  const params = new URLSearchParams(body.toString("utf8"));
  const strategy = params.get("strategy");
  if (strategy && strategy !== "oauth_google") return true;
  if (params.get("password") !== null) return true;
  // Starting a sign-in/up by identifier (email/phone/username) instead of OAuth
  if (!strategy && /^\/v1\/client\/sign_(ins|ups)$/.test(path.split("?")[0])) {
    if (params.get("identifier") || params.get("email_address") || params.get("phone_number")) {
      return true;
    }
  }
  return false;
}

// Forwards Frontend API requests to Clerk with the proxy headers Clerk
// requires. MUST be mounted before any body parsers (it forwards raw bytes).
export const clerkProxy: RequestHandler = async (req: Request, res: Response) => {
  try {
    const target = proxyTarget();
    const suffix = req.originalUrl.slice(PROXY_PATH.length) || "/";
    const url = `https://${target}${suffix}`;
    const hasBody = !["GET", "HEAD"].includes(req.method);
    const body = hasBody ? await readRawBody(req) : undefined;

    const pathOnly = suffix.split("?")[0];
    if (body && violatesGoogleOnly(req.method, pathOnly, body)) {
      return res.status(403).json({
        errors: [{ message: "Only Google sign-in is allowed", code: "strategy_not_allowed" }],
      });
    }

    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(req.headers)) {
      if (typeof value !== "string") continue;
      const k = key.toLowerCase();
      if (["host", "connection", "content-length", "accept-encoding"].includes(k)) continue;
      headers[key] = value;
    }
    // Replit terminates TLS in front of the app; the public origin is
    // always https (localhost dev never uses the proxy).
    const scheme = req.hostname === "localhost" ? req.protocol : "https";
    headers["Clerk-Proxy-Url"] = `${scheme}://${req.get("host")}${PROXY_PATH}`;
    headers["Clerk-Secret-Key"] = process.env.CLERK_SECRET_KEY || "";
    headers["X-Forwarded-For"] = req.ip || "";

    const upstream = await fetch(url, {
      method: req.method,
      headers,
      body,
      redirect: "manual",
    });

    res.status(upstream.status);
    upstream.headers.forEach((value, key) => {
      const k = key.toLowerCase();
      if (
        ["content-encoding", "content-length", "transfer-encoding", "connection", "set-cookie"].includes(k)
      )
        return;
      res.setHeader(key, value);
    });
    // Set-Cookie must be forwarded as separate headers (session cookies).
    const cookies = upstream.headers.getSetCookie?.() ?? [];
    if (cookies.length > 0) res.setHeader("Set-Cookie", cookies);

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.end(buf);
  } catch (error) {
    console.error("Clerk proxy error:", error);
    res.status(502).json({ message: "Auth service unavailable" });
  }
};

export function resolvePublishableKey(host: string): string {
  return publishableKeyFromHost(host, process.env.CLERK_PUBLISHABLE_KEY);
}

export async function getClerkConfig(host?: string): Promise<{ publishableKey: string }> {
  const fallback = process.env.VITE_CLERK_PUBLISHABLE_KEY || process.env.CLERK_PUBLISHABLE_KEY;
  if (!fallback) throw new Error("Clerk is not configured");
  const publishableKey = host ? publishableKeyFromHost(host, fallback) : fallback;
  return { publishableKey };
}

export interface ClerkUserInfo {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
}

const userCache = new Map<string, { at: number; user: ClerkUserInfo }>();
const USER_CACHE_MS = 5 * 60 * 1000;

export async function getClerkUser(userId: string): Promise<ClerkUserInfo> {
  const cached = userCache.get(userId);
  if (cached && Date.now() - cached.at < USER_CACHE_MS) return cached.user;
  if (!clerkClient) throw new Error("Clerk is not initialized");

  const u = await clerkClient.users.getUser(userId);
  const primaryEmail =
    u.emailAddresses.find((e) => e.id === u.primaryEmailAddressId)?.emailAddress ??
    u.emailAddresses[0]?.emailAddress ??
    null;
  const user: ClerkUserInfo = {
    id: u.id,
    email: primaryEmail,
    firstName: u.firstName ?? null,
    lastName: u.lastName ?? null,
    profileImageUrl: u.imageUrl ?? null,
  };
  userCache.set(userId, { at: Date.now(), user });
  return user;
}

// Middleware: requires a valid Clerk session; sets req.clerkUserId.
export const isAuthenticated: RequestHandler = (req: any, res, next) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ message: "Unauthorized" });
  req.clerkUserId = userId;
  next();
};

// Mounts Clerk's session middleware (reads the __session cookie).
export async function setupAuth(app: Express): Promise<void> {
  const secretKey = process.env.CLERK_SECRET_KEY;
  const basePk = process.env.CLERK_PUBLISHABLE_KEY;
  if (!secretKey || !basePk) {
    console.error("Clerk env vars missing - auth will not work");
    return;
  }

  clerkClient = createClerkClient({ secretKey, publishableKey: basePk });

  app.use(
    clerkMiddleware((req) => {
      const publishableKey = resolvePublishableKey(req.hostname);
      return {
        secretKey,
        publishableKey,
        // Proxy only applies to production (host-derived) keys; dev
        // instances use their *.clerk.accounts.dev FAPI directly.
        proxyUrl: publishableKey.startsWith("pk_test_")
          ? undefined
          : `https://${req.get("host")}${PROXY_PATH}`,
      };
    })
  );

  console.log(
    `Clerk auth ready (managed instance: ${fapiFromPublishableKey(basePk) ?? "unknown"})`
  );
}
