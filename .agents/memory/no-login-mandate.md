---
name: No login mandate
description: Owner ordered ALL login removed (July 4, 2026) after Google OAuth redirect_uri_mismatch frustration.
---

The owner demanded "RIP OUT ALL LOGIN" after repeated Google `redirect_uri_mismatch` errors (he never registered the callback URLs in his Google Cloud Console; he shares one OAuth client across many apps and each app's callback URL must be registered there manually — only he can do it).

**Rule:** The app is fully open. Do NOT reintroduce any login (Clerk, Google OAuth, Replit Auth, passwords) unless the owner explicitly asks.

**Why:** Clerk was ripped out by owner mandate earlier the same day; direct Google OAuth then failed on his unfinished Console step; he chose zero auth over fixing it.

**How to apply:** The /administrative page and its stats endpoint are intentionally ungated. The client-side AuthContext (legacy credits) remains but is inert — no /api/auth/* endpoints exist on the server. If he later wants login back, the only option that avoids Google Console setup is Replit Auth.
