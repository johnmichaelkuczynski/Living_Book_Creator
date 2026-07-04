---
name: Google OAuth auth
description: The app's login is direct Google OAuth (no auth service) — owner rules and pitfalls
---

# Direct Google OAuth (current, owner-mandated)

- The owner explicitly forbids ALL third-party auth services (Clerk, Auth0, Firebase, Replit Auth). Clerk was fully removed (packages, proxy, provider). **Never reintroduce an auth middleman.**
- Login uses the owner's ONE shared Google OAuth client, credentials in his Account Vault as `GOOGLE_OAUTH_CLIENT_ID` / `GOOGLE_OAUTH_CLIENT_SECRET` (auto-filled when requested via the secrets panel). Never generate new Google credentials or send him to create keys.
- Sessions are hand-rolled HMAC-signed httpOnly SameSite=Lax cookies using `SESSION_SECRET` — no session table, no JWT in localStorage.
- Each new domain requires its callback URL (`https://<domain>/api/auth/google/callback`) pasted into the shared client's Authorized redirect URIs in Google Cloud Console — that is the owner's one manual step per app.

**Why:** the owner rejected per-app managed Clerk instances and dev/prod key juggling; the shared client makes every app work with one Google Console entry per domain.

**Pitfalls learned:**
- Vault-pasted secrets can carry an invisible leading `\u00A0` — always strip `[\s\u00A0\u200B]` from env secrets before use, or Google rejects with invalid_client.
- `x-forwarded-proto`/`x-forwarded-host` may be comma-separated chains behind Replit's proxy — take the first value or Secure cookies silently drop.
- Google 403s its sign-in page inside iframes: in the Replit preview the sign-in link must break out via `window.top.location`.
- Only Google-verified emails get sessions (admin gate is email-based: johnmichaelkuczynski@gmail.com, server-side 403).
- If the consent screen is in "Testing" mode, the public is blocked — owner must set it to "In production" (one-time, affects all apps sharing the client).
- Changes reach livingbookcreator.xyz only after republish. Stale CLERK_* secrets may linger in the Secrets tab (agent cannot delete secrets); they are unused and harmless but the owner can delete them.
