// Clerk authentication — uses the user's own Clerk account via the Replit connector.
// The secret key comes from the connected Clerk integration at runtime;
// the publishable key is derived from the instance's frontend API domain.
import { clerkMiddleware, getAuth, createClerkClient, type ClerkClient } from "@clerk/express";
import type { Express, RequestHandler } from "express";

interface ClerkKeys {
  secretKey: string;
  publishableKey: string;
}

let cachedKeys: ClerkKeys | null = null;
let clerkClient: ClerkClient | null = null;

async function fetchConnectorSecretKey(): Promise<string | null> {
  try {
    const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
    if (!hostname) return null;
    const xReplitToken = process.env.REPL_IDENTITY
      ? "repl " + process.env.REPL_IDENTITY
      : process.env.WEB_REPL_RENEWAL
        ? "depl " + process.env.WEB_REPL_RENEWAL
        : null;
    if (!xReplitToken) return null;
    const res = await fetch(
      `https://${hostname}/api/v2/connection?include_secrets=true&connector_names=clerk`,
      { headers: { Accept: "application/json", X_REPLIT_TOKEN: xReplitToken } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data.items?.[0]?.settings?.api_key ?? null;
  } catch {
    return null;
  }
}

async function derivePublishableKey(secretKey: string): Promise<string | null> {
  try {
    const res = await fetch("https://api.clerk.com/v1/domains", {
      headers: { Authorization: `Bearer ${secretKey}` },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const fapi: string | undefined = data.data?.[0]?.frontend_api_url;
    if (!fapi) return null;
    const host = fapi.replace(/^https?:\/\//, "");
    const prefix = secretKey.startsWith("sk_live_") ? "pk_live_" : "pk_test_";
    return prefix + Buffer.from(host + "$").toString("base64");
  } catch {
    return null;
  }
}

async function resolveKeys(): Promise<ClerkKeys | null> {
  if (cachedKeys) return cachedKeys;

  // 0. Production keys (sk_live_) provided via secrets take top priority —
  // the connector currently holds a development-instance key, so once the
  // user creates a Clerk production instance its live keys must win.
  const liveSk = process.env.CLERK_SECRET_KEY;
  if (liveSk?.startsWith("sk_live_")) {
    const envPk = process.env.VITE_CLERK_PUBLISHABLE_KEY;
    const pk = envPk?.startsWith("pk_live_") ? envPk : await derivePublishableKey(liveSk);
    if (!pk) {
      // Fail closed: never silently fall back to dev/test keys when
      // production keys were explicitly provided.
      throw new Error(
        "CLERK_SECRET_KEY is a production (sk_live_) key but no matching pk_live_ publishable key could be resolved. Set VITE_CLERK_PUBLISHABLE_KEY to the pk_live_ key from the same Clerk production instance."
      );
    }
    cachedKeys = { secretKey: liveSk, publishableKey: pk };
    return cachedKeys;
  }

  // 1. Preferred: the user's own Clerk account via the Replit connector
  const connectorSk = await fetchConnectorSecretKey();
  if (connectorSk) {
    const pk = await derivePublishableKey(connectorSk);
    if (pk) {
      cachedKeys = { secretKey: connectorSk, publishableKey: pk };
      return cachedKeys;
    }
  }

  // 2. Fallback: keys provided via secrets
  const envSk = process.env.CLERK_SECRET_KEY;
  const envPk = process.env.VITE_CLERK_PUBLISHABLE_KEY;
  if (envSk && envPk) {
    cachedKeys = { secretKey: envSk, publishableKey: envPk };
    return cachedKeys;
  }
  return null;
}

export async function getClerkConfig(): Promise<{ publishableKey: string }> {
  const keys = await resolveKeys();
  if (!keys) throw new Error("Clerk is not configured");
  return { publishableKey: keys.publishableKey };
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

// Mounts Clerk's session middleware (reads __session cookie or Authorization header).
export async function setupAuth(app: Express): Promise<void> {
  const keys = await resolveKeys();
  if (!keys) {
    console.error("Clerk keys unavailable - auth will not work");
    return;
  }
  // Scrub leftover env vars from the old managed Clerk setup — @clerk/express
  // silently reads these and they can point at the wrong instance or a proxy
  // that no longer exists, causing infinite handshake redirect loops.
  for (const name of [
    "CLERK_PROXY_URL",
    "CLERK_DOMAIN",
    "CLERK_IS_SATELLITE",
    "CLERK_PUBLISHABLE_KEY",
    "CLERK_SECRET_KEY",
    "CLERK_SIGN_IN_URL",
    "CLERK_SIGN_UP_URL",
    "CLERK_JWT_KEY",
    "CLERK_API_URL",
  ]) {
    delete process.env[name];
  }
  clerkClient = createClerkClient({
    secretKey: keys.secretKey,
    publishableKey: keys.publishableKey,
  });
  app.use(
    clerkMiddleware({
      secretKey: keys.secretKey,
      publishableKey: keys.publishableKey,
    })
  );
  const fapi = Buffer.from(keys.publishableKey.split("_")[2] ?? "", "base64").toString();
  console.log(`Clerk auth ready (instance: ${fapi.replace(/\$$/, "")})`);
}
