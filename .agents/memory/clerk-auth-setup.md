---
name: Clerk auth setup
description: How Clerk auth is wired in this app and the pitfalls that broke it before
---

# Clerk auth in this app (Replit-managed whitelabel — current)

- The app uses the **Replit-managed whitelabel Clerk instance** (topical-ladybird-19, provisioned via setupClerkWhitelabelAuth). This satisfies the user's hard rule "new unique per-app credentials, production keys on the live site": the platform swaps the env keys to pk_live/sk_live automatically at publish. The earlier connector approach (user's "Know Thyself" app, rare-macaw-89) was abandoned because it shared credentials across the user's apps.
- **Wiring (Path A):** server hosts a Frontend-API proxy at `/api/__clerk` (mounted BEFORE body parsers) forwarding to Clerk with `Clerk-Proxy-Url`/`Clerk-Secret-Key`/`X-Forwarded-For`; Set-Cookie forwarded via `getSetCookie()` as separate headers. `clerkMiddleware` gets per-request options: `publishableKeyFromHost(req.hostname, env pk)` from `@clerk/shared/keys`; frontend derives its key the same way from `VITE_CLERK_PUBLISHABLE_KEY`. `proxyUrl` is passed **only for non-pk_test keys** — dev instances talk to `*.clerk.accounts.dev` directly, and an https-coerced proxy URL breaks plain-http localhost.
- **Google-only (config not exposed):** the managed instance keeps password/email enabled and neither the setup callback nor the public Backend API can disable them. Enforced instead at the proxy: POST/PATCH to `/v1/client/sign_ins|sign_ups` with a non-`oauth_google` strategy, a password, or an identifier start is rejected 403. UI exposes only the Google button; legacy /api/auth/register|login return 410.
- **Iframe pitfall:** Google 403s its sign-in page inside iframes (Replit preview). Sign-in button detects `window.self !== window.top`, builds the OAuth URL via `signIn.create` and navigates `window.top` (fallback `window.open`).

**Why:** stale/foreign CLERK_* env keys previously shadowed the active instance and @clerk/express silently reads `CLERK_PROXY_URL`/`CLERK_PUBLISHABLE_KEY` from env — in production this caused an infinite handshake redirect loop at `/api/__clerk/v1/client/handshake`. Now the env vars ARE the source of truth (managed setup owns them) — do NOT scrub them.

**How to apply:** if auth breaks, decode the pk's 3rd `_`-segment (base64, trailing `$`) to see which instance/host is active, check deployment logs for handshake loops, and confirm `/api/__clerk/v1/environment` returns 200 through the proxy. Stale dev-browser cookies (`__clerk_db_jwt`) from a previous instance cause FAPI 401 loops — App.tsx purges them before mounting ClerkProvider. Changes only reach livingbookcreator.xyz after republish; dev and production keep separate user accounts.
