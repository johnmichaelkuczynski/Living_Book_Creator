import crypto from "crypto";
import type { NextFunction, Request, Response } from "express";
import {
  finalizeAnonymousAiUse,
  getGoogleUserForSession,
  reserveAnonymousAiUse,
} from "./googleAuthStore";

export const ANONYMOUS_AI_ALLOWANCE = 3;

const GOOGLE_SESSION_COOKIE = "zhi_google_session";
const TRIAL_VISITOR_COOKIE = "zhi_ai_trial_visitor";

const AI_OPERATION_PATHS = new Set([
  "/api/question-sets/generate",
  "/api/question-sets/generate-stream",
  "/api/format-text",
  "/api/rewrite-chunk",
  "/api/summary-thesis",
  "/api/generate-structured-diagram",
  "/api/generate-tractatus-tree",
  "/api/generate-comparative-diagram",
  "/api/position-statement",
  "/api/position-statement-quotes",
  "/api/dialectical-analysis",
  "/api/study-guide",
  "/api/generate-podcast",
  "/api/podcast-audio",
  "/api/chat/selection",
  "/api/chat/contextual",
  "/api/chat/message",
  "/api/rewrite",
  "/api/documents/synthesize",
  "/api/synthesize-documents",
  "/api/compare-contrast",
  "/api/compare-mentalities",
  "/api/create-dialogue",
  "/api/two-doc-question-set",
  "/api/two-doc-mind-map",
  "/api/compare/message",
  "/api/generate-summary-thesis",
  "/api/generate-thesis-deep-dive",
  "/api/generate-suggested-readings",
  "/api/generate-podcast-script",
  "/api/generate-podcast-audio",
  "/api/rewrite-content",
  "/api/generate-test",
  "/api/grade-test",
  "/api/two-doc-test",
  "/api/two-doc-test/grade",
  "/api/generate-strict-outline",
  "/api/generate-full-document",
  "/api/generate-full-document-from-outline",
]);

function isAiOperationPath(path: string): boolean {
  return AI_OPERATION_PATHS.has(path) || /^\/api\/chat\/\d+\/message$/.test(path);
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  return Object.fromEntries(
    header.split(";").map((part) => {
      const index = part.indexOf("=");
      const key = index >= 0 ? part.slice(0, index).trim() : part.trim();
      const value = index >= 0 ? part.slice(index + 1).trim() : "";
      try {
        return [key, decodeURIComponent(value)];
      } catch {
        return [key, ""];
      }
    }),
  );
}

function signatureFor(value: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(value).digest("base64url");
}

export function encodeTrialVisitor(visitorId: string, secret: string): string {
  return `${visitorId}.${signatureFor(visitorId, secret)}`;
}

export function decodeTrialVisitor(value: string | undefined, secret: string): string | null {
  if (!value) return null;
  const separator = value.lastIndexOf(".");
  if (separator <= 0) return null;
  const visitorId = value.slice(0, separator);
  const suppliedSignature = value.slice(separator + 1);
  if (!/^[a-f0-9]{48}$/.test(visitorId) || !suppliedSignature) return null;
  const expectedSignature = signatureFor(visitorId, secret);
  const supplied = Buffer.from(suppliedSignature);
  const expected = Buffer.from(expectedSignature);
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) return null;
  return visitorId;
}

function isSecureRequest(req: Request): boolean {
  return req.secure || req.headers["x-forwarded-proto"] === "https";
}

function setTrialVisitorCookie(res: Response, req: Request, value: string): void {
  const attributes = [
    `${TRIAL_VISITOR_COOKIE}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=31536000",
    process.env.NODE_ENV === "production" || isSecureRequest(req) ? "Secure" : "",
  ].filter(Boolean);
  res.append("Set-Cookie", attributes.join("; "));
}

export async function enforceAnonymousAiTrial(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (
    process.env.AI_TRIAL_GATE_DISABLED === "true" ||
    req.method !== "POST" ||
    !isAiOperationPath(req.path)
  ) {
    next();
    return;
  }

  const cookies = parseCookies(req);
  const googleSession = cookies[GOOGLE_SESSION_COOKIE];
  if (googleSession) {
    try {
      const user = await getGoogleUserForSession(googleSession);
      if (user) {
        next();
        return;
      }
    } catch (error) {
      console.error("Google session lookup failed while checking AI trial access:", error);
      res.status(503).json({ error: "Sign-in status is temporarily unavailable. Please try again." });
      return;
    }
  }

  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    console.error("SESSION_SECRET is required to enforce the anonymous AI allowance");
    res.status(503).json({ error: "AI access is temporarily unavailable. Please try again." });
    return;
  }

  let visitorId = decodeTrialVisitor(cookies[TRIAL_VISITOR_COOKIE], secret);
  if (!visitorId) {
    visitorId = crypto.randomBytes(24).toString("hex");
    setTrialVisitorCookie(res, req, encodeTrialVisitor(visitorId, secret));
  }
  const visitorKey = `cookie:${visitorId}`;

  const reservationId = crypto.randomUUID();
  let used: number | null;
  try {
    used = await reserveAnonymousAiUse(
      visitorKey,
      ANONYMOUS_AI_ALLOWANCE,
      reservationId,
    );
  } catch (error) {
    console.error("Anonymous AI allowance lookup failed:", error);
    res.status(503).json({ error: "AI access is temporarily unavailable. Please try again." });
    return;
  }
  if (used === null) {
    res.setHeader("X-Google-Auth-Required", "true");
    res.status(401).json({
      error: "Sign in with Google to continue using AI functions.",
      authRequired: true,
      allowance: ANONYMOUS_AI_ALLOWANCE,
      used: ANONYMOUS_AI_ALLOWANCE,
      remaining: 0,
    });
    return;
  }

  res.setHeader("X-Anonymous-AI-Allowance", String(ANONYMOUS_AI_ALLOWANCE));
  res.setHeader("X-Anonymous-AI-Used", String(used));
  res.setHeader("X-Anonymous-AI-Remaining", String(ANONYMOUS_AI_ALLOWANCE - used));

  let finalizationStarted = false;
  const finalize = (successful: boolean) => {
    if (finalizationStarted) return;
    finalizationStarted = true;
    void finalizeAnonymousAiUse(reservationId, successful).catch((error) => {
      console.error("Failed to finalize anonymous AI trial use:", error);
    });
  };
  res.once("finish", () => finalize(res.statusCode < 400));
  res.once("close", () => {
    if (!res.writableFinished) finalize(false);
  });
  next();
}