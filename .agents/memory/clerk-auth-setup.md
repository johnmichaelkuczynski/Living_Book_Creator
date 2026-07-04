---
name: Clerk auth setup
description: How Clerk auth is wired in this app and the pitfalls that broke it before
---

# Clerk auth in this app

- The user wants THEIR OWN Clerk app ("Know Thyself", instance rare-macaw-89) — never the Replit-managed whitelabel instance (topical-ladybird-19). **Never run setupClerkWhitelabelAuth.**
- Server resolves the secret key at runtime from the Replit Clerk connector; the publishable key is derived from the instance's `/v1/domains` frontend_api_url (base64 of host + `$`). Frontend always fetches the key from `/api/auth/config` — env vars are treated as untrusted fallback only.

**Why:** Secrets store contained stale managed-instance keys (`CLERK_*`, `VITE_CLERK_PUBLISHABLE_KEY` = topical-ladybird) that repeatedly shadowed the user's real keys, and @clerk/express silently reads `CLERK_PROXY_URL`, `CLERK_PUBLISHABLE_KEY`, `CLERK_DOMAIN`, etc. from env. In production this caused an infinite handshake redirect loop (`/api/__clerk/v1/client/handshake`, "instance keys do not match").

**Production keys:** resolveKeys gives top priority to `sk_live_` env keys and fails closed (throws at boot) if a live sk is set without a resolvable pk_live. The connector holds a dev-instance key; going fully production requires the user to create a Production instance in their Clerk dashboard (domain + own Google OAuth creds) and paste pk_live/sk_live into secrets. Legacy username/password endpoints (/api/auth/register, /api/auth/login) return 410 — Google is the only login.

**How to apply:** setupAuth deletes all `CLERK_*` env vars in-process before mounting `clerkMiddleware` and passes keys explicitly. If auth breaks again, first check which instance `/api/auth/config` serves (decode base64 of pk part 3) and look for handshake-loop redirects in deployment logs. Stale dev-browser cookies (`__clerk_db_jwt`) from a previous instance cause FAPI 401 loops — App.tsx purges them before mounting ClerkProvider. Changes only reach livingbookcreator.xyz after republish.
