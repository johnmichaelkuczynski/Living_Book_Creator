---
name: App-wide optional Google authentication
description: The confirmed access policy for Google identity across the existing app and future Big Doc features.
---

Google identity applies to the whole application, including the existing app and future Big Doc
features. It must remain optional during development and during the public production trial.
Development access cannot depend on Google authentication. Production visitors must see and use
the full interface before exhausting a separately defined free allowance; only continued AI use
after that allowance may require sign-in. Never replace the app with a login wall.

**Why:** The user explicitly corrected an earlier Big-Doc-only interpretation and confirmed that
Google identity is app-wide while access remains public initially.

**How to apply:** Keep identity state separate from the existing anonymous visitor workspace.
Enforce any future allowance only at AI-operation boundaries after its size is approved; do not
hide pages or block document inspection.