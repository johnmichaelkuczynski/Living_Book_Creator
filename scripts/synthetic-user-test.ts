/**
 * Synthetic user test: simulates a Google-logged-in user end to end.
 *
 * - Upserts a synthetic user (and the admin) exactly like the OAuth callback does
 * - Mints valid session cookies with SESSION_SECRET (same HMAC scheme as the server)
 * - Exercises the Google login handshake as far as an automated test can go
 *   (a real Google account chooser cannot be scripted — Google blocks bots)
 * - Tests every auth rule: 401s, admin 403/200, logout, tampered/expired cookies
 * - Creates and fetches a document as the synthetic user
 * - Runs the built-in full diagnostic (DB + every AI credential)
 *
 * Run: npx tsx scripts/synthetic-user-test.ts
 */
import crypto from "crypto";
import { authStorage } from "../server/replit_integrations/auth/storage";

const BASE = "http://localhost:5000";
const ADMIN_EMAIL = "johnmichaelkuczynski@gmail.com";

const results: { name: string; ok: boolean; detail: string }[] = [];
function record(name: string, ok: boolean, detail: string) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name} — ${detail}`);
}

function cleanEnv(name: string): string {
  const v = process.env[name]?.replace(/^[\s\u00A0\u200B]+|[\s\u00A0\u200B]+$/g, "");
  if (!v) throw new Error(`${name} missing`);
  return v;
}

function mintSession(uid: string, email: string, name: string | null, expMs: number): string {
  const secret = cleanEnv("SESSION_SECRET");
  const payload = Buffer.from(JSON.stringify({ uid, email, name, exp: expMs }), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return `lbc_session=${encodeURIComponent(`${payload}.${sig}`)}`;
}

async function req(path: string, opts: RequestInit & { cookie?: string } = {}) {
  const headers: Record<string, string> = { ...(opts.headers as any) };
  if (opts.cookie) headers["Cookie"] = opts.cookie;
  const res = await fetch(`${BASE}${path}`, { ...opts, headers, redirect: "manual" });
  let body: any = null;
  const text = await res.text();
  try { body = JSON.parse(text); } catch { body = text; }
  return { status: res.status, headers: res.headers, body };
}

async function main() {
  const DAY = 24 * 3600 * 1000;
  const synthId = "google:synthetic-test-user";
  const synthEmail = "synthetic.tester@example.com";

  // ---- 0. Credentials present ----
  for (const k of ["GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET", "SESSION_SECRET"]) {
    try { cleanEnv(k); record(`secret ${k}`, true, "present"); }
    catch { record(`secret ${k}`, false, "MISSING"); }
  }

  // ---- 1. Simulate what the OAuth callback does: upsert + login event ----
  await authStorage.upsertUser({
    id: synthId, email: synthEmail, firstName: "Synthetic", lastName: "Tester", profileImageUrl: null,
  });
  await authStorage.recordLogin(synthId, synthEmail, "Synthetic Tester");
  const stored = await authStorage.getUser(synthId);
  record("callback simulation: upsert user + login event", !!stored && stored.email === synthEmail,
    stored ? `user ${stored.id} in DB` : "user not found after upsert");

  const userCookie = mintSession(synthId, synthEmail, "Synthetic Tester", Date.now() + DAY);
  const adminCookie = mintSession("google:synthetic-admin", ADMIN_EMAIL, "John-Michael Kuczynski", Date.now() + DAY);

  // ---- 2. Google login handshake ----
  const g = await req("/api/auth/google");
  const loc = g.headers.get("location") || "";
  const stateCookie = (g.headers.get("set-cookie") || "").match(/lbc_oauth_state=([^;]+)/)?.[1];
  record("GET /api/auth/google 302s to Google", g.status === 302 && loc.startsWith("https://accounts.google.com/o/oauth2/v2/auth"), `status ${g.status}`);
  record("auth URL has scope+prompt+state", loc.includes("scope=openid+email+profile") && loc.includes("prompt=select_account") && loc.includes(`state=${stateCookie}`), "CSRF state matches cookie");

  const badState = await req(`/api/auth/google/callback?code=x&state=WRONG`, { cookie: `lbc_oauth_state=${stateCookie}` });
  record("callback rejects forged state (CSRF)", badState.status === 400, `status ${badState.status}`);

  const fakeCode = await req(`/api/auth/google/callback?code=fake-code&state=${stateCookie}`, { cookie: `lbc_oauth_state=${stateCookie}` });
  record("callback with fake code reaches Google token exchange", fakeCode.status === 502, `status ${fakeCode.status} (Google rejected the fake code — flow wiring is correct)`);

  // ---- 3. Session rules ----
  const anon = await req("/api/auth/me");
  record("anonymous /api/auth/me → 401", anon.status === 401, `status ${anon.status}`);

  const me = await req("/api/auth/me", { cookie: userCookie });
  record("synthetic user /api/auth/me → 200", me.status === 200 && me.body?.email === synthEmail, JSON.stringify(me.body));

  const user = await req("/api/auth/user", { cookie: userCookie });
  record("synthetic user /api/auth/user → 200, not admin", user.status === 200 && user.body?.isAdmin === false, `isAdmin=${user.body?.isAdmin}`);

  const tampered = await req("/api/auth/me", { cookie: userCookie.replace(/.$/, (c) => (c === "A" ? "B" : "A")) });
  record("tampered session signature → 401", tampered.status === 401, `status ${tampered.status}`);

  const expired = await req("/api/auth/me", { cookie: mintSession(synthId, synthEmail, null, Date.now() - 1000) });
  record("expired session → 401", expired.status === 401, `status ${expired.status}`);

  // ---- 4. Admin gate ----
  const adminAsUser = await req("/api/admin/visits", { cookie: userCookie });
  record("regular user /api/admin/visits → 403", adminAsUser.status === 403, `status ${adminAsUser.status}`);
  const adminAnon = await req("/api/admin/visits");
  record("anonymous /api/admin/visits → 401", adminAnon.status === 401, `status ${adminAnon.status}`);
  const adminOk = await req("/api/admin/visits", { cookie: adminCookie });
  record("admin /api/admin/visits → 200 with stats", adminOk.status === 200 && !!adminOk.body?.totals, `allTime=${adminOk.body?.totals?.allTime}, visits=${adminOk.body?.visits?.length}`);

  // ---- 5. Legacy auth is dead ----
  const reg = await req("/api/auth/register", { method: "POST" });
  const login = await req("/api/auth/login", { method: "POST" });
  record("legacy register/login → 410", reg.status === 410 && login.status === 410, `${reg.status}/${login.status}`);

  // ---- 6. Logout ----
  const out = await req("/api/auth/logout", { method: "POST", cookie: userCookie });
  const cleared = (out.headers.get("set-cookie") || "").includes("lbc_session=;");
  record("logout clears session cookie", (out.status === 303 || out.status === 302) && cleared, `status ${out.status}`);

  // ---- 7. App functionality as the synthetic user ----
  const created = await req("/api/documents/create-from-text", {
    method: "POST", cookie: userCookie,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: "Synthetic user test document. All men are mortal. Socrates is a man. Therefore Socrates is mortal.", title: "Synthetic Test Doc" }),
  });
  const docId = created.body?.document?.id ?? created.body?.id;
  record("create document from text", created.status === 200 && !!docId, `status ${created.status}, id=${docId}`);
  if (docId) {
    const fetched = await req(`/api/documents/${docId}`, { cookie: userCookie });
    record("fetch created document", fetched.status === 200, `status ${fetched.status}`);
  }

  // ---- 8. Full built-in diagnostic (DB + all AI provider credentials) ----
  console.log("\nRunning full credential/provider diagnostic (this pings every AI service)...");
  const diag = await req("/api/diagnostics/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  if (diag.status === 200 && Array.isArray(diag.body?.checks)) {
    for (const c of diag.body.checks) {
      const ok = c.status === "pass" || c.status === "skip" || c.status === "warn";
      record(`diagnostic: ${c.name}`, ok, `${c.status}${c.message ? " — " + c.message : ""}`);
    }
  } else {
    record("built-in diagnostics", false, `status ${diag.status}`);
  }

  // ---- Summary ----
  const fails = results.filter((r) => !r.ok);
  console.log(`\n===== SYNTHETIC USER TEST SUMMARY =====`);
  console.log(`${results.length - fails.length}/${results.length} checks passed`);
  if (fails.length) {
    console.log("FAILURES:");
    for (const f of fails) console.log(`  - ${f.name}: ${f.detail}`);
    process.exit(1);
  }
  process.exit(0);
}

main().catch((err) => { console.error("Test crashed:", err); process.exit(1); });
