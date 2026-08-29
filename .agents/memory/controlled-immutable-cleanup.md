---
name: Controlled immutable cleanup
description: Why immutable analysis records use a transaction-scoped exception during owner-requested document deletion.
---

Keep analysis records immutable during ordinary operation, but allow their removal only through the owner-scoped document deletion transaction. That transaction must lock the document and every associated job before checking for active work, then enable a transaction-local cleanup flag for the cascading delete.

**Why:** An unconditional delete-blocking trigger also blocks legitimate foreign-key cascades. Checking active jobs without locking them can race with the background worker changing a queued job to running.

**How to apply:** Any new dependent analysis table must have an intentional cascading or nullifying foreign-key action. Any new worker admission path must serialize with the same job locks used by document deletion.