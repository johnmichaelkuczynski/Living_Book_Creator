// Clerk authentication (Replit-managed whitelabel instance).
// Uses CLERK_SECRET_KEY / CLERK_PUBLISHABLE_KEY env vars set by the managed setup.
import { clerkMiddleware, getAuth, createClerkClient } from "@clerk/express";
import type { Express, RequestHandler } from "express";

// Only use the keys the user provides: CLERK_SECRET_KEY + VITE_CLERK_PUBLISHABLE_KEY.
// Deliberately ignore CLERK_PUBLISHABLE_KEY (leftover from an old auto-setup).
const PUBLISHABLE_KEY = process.env.VITE_CLERK_PUBLISHABLE_KEY;

const clerkClient = createClerkClient({
  secretKey: process.env.CLERK_SECRET_KEY,
  publishableKey: PUBLISHABLE_KEY,
});

export async function getClerkConfig(): Promise<{ publishableKey: string }> {
  if (!PUBLISHABLE_KEY) throw new Error("Clerk publishable key is not configured");
  return { publishableKey: PUBLISHABLE_KEY };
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
  if (!process.env.CLERK_SECRET_KEY || !PUBLISHABLE_KEY) {
    console.error("Clerk env vars missing - auth will not work");
    return;
  }
  app.use(
    clerkMiddleware({
      secretKey: process.env.CLERK_SECRET_KEY,
      publishableKey: PUBLISHABLE_KEY,
    })
  );
  console.log("Clerk auth ready");
}
