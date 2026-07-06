---
name: Canonical Google auth mandate
description: Owner's rules for authentication in this app — verbatim canonical auth.ts, optional login, domain-only edits
---

# Canonical Google auth (supersedes the July 4, 2026 "no login" mandate)

The owner reversed the "rip out all login" order on July 5, 2026. He supplied a canonical `server/auth.ts` from his working app textsurgeonplus.xyz and demands it be used **verbatim** — passport-google-oauth20 + express-session + connect-pg-simple.

**Rules:**
- Never rewrite, regenerate, or replace `server/auth.ts` with a different auth system (no Replit Auth, Clerk, Auth.js, etc. — Clerk was already ripped out once).
- Only app-specific values may differ from his canonical file: production domain, www domain, `getCallbackURL()` fallback, `trustedHosts`.
- Login is MANDATORY as of July 6, 2026 ("if they do not sign in with Google, they do not see the site. PERIOD"): full-page login wall in App.tsx plus an `/api`-wide auth gate added in routes.ts AFTER setupAuth (auth.ts's own routes register earlier so stay reachable). The gate lives in routes.ts, NOT auth.ts.
- Admin analytics beyond the canonical payload (e.g. weekly buckets) go in a separate routes.ts endpoint (`/api/admin/analytics`) importing isAdmin — never edit auth.ts's `/api/admin/visits`.
- The diagnostics service probes its own HTTP endpoints; any API-wide gate breaks it unless the caller's session cookie is forwarded into those internal fetches (done via `runFullDiagnostic(baseUrl, cookie)`).

**Why:** Two previous auth systems (Clerk, hand-rolled Google OAuth) failed because the owner shares one Google OAuth client across apps and had unregistered redirect URIs (redirect_uri_mismatch). His canonical file solves this with per-request trusted-host callback URLs; he wants that exact behavior preserved.

**How to apply:** Any future auth change request — first check it against these rules; edits inside auth.ts beyond domain values need his explicit sign-off. Google credentials come from GOOGLE_LOGIN_CLIENT_ID/SECRET (preferred, shared across his apps) with GOOGLE_OAUTH_*/GOOGLE_* fallbacks. Each login domain's `/auth/google/callback` URI must be registered in his Google Cloud Console or login 400s.
