---
name: Coolify portability
description: Deployment target and database-separation constraints for the self-hosted application.
---

The user's deployment target is Coolify on linux/arm64 behind a Traefik HTTPS reverse proxy.

**Why:** The user explicitly requested this hosting target rather than a platform-managed deployment.

**How to apply:** Keep builds architecture-neutral, use standard PostgreSQL and runtime configuration, and do not reintroduce platform-only frontend plugins or private package-registry URLs into portable lockfiles.

Preserve the distinction between core application data and an existing separate book-job database. Renaming configuration must not silently move or merge stored jobs.

**Why:** Earlier deployments used different database settings for core data and durable book processing; switching both to one URL can make saved work appear missing.

**How to apply:** Prefer `DATABASE_URL` for core data and optional `JOB_DATABASE_URL` for existing separate job storage. The legacy external job-URL alias is compatibility only, not a requirement for new deployments. Do not migrate data merely to rename a variable.
