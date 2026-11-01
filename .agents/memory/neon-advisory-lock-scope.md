---
name: Neon advisory lock scope
description: Safe PostgreSQL advisory-lock usage with the project's pooled Neon database connections.
---

Use transaction-scoped advisory locks for worker/test coordination. Do not use session-scoped advisory locks through the Neon pooled connection.

**Why:** A session lock can outlive the Node process inside the pooler and later appear on a reassigned backend, leaving unrelated workers or tests blocked. Transaction locks release automatically on commit, rollback, or disconnect.

**How to apply:** Pair `pg_advisory_xact_lock` with an explicit transaction whenever coordinating queue claims or integration fixtures against Neon.