---
name: Progressive result checkpoints
description: Durability rule for long jobs that must expose completed work before final synthesis.
---

Commit each completed work unit and its user-visible partial snapshot in the same transaction. Fence that transaction both before work and immediately before commit with a unique per-claim lease token, an unexpired lease, active status, and no pause/cancel request. In PostgreSQL, the commit-time expiry check must use wall-clock time such as `clock_timestamp()`, not transaction-stable `now()`. Partial updates must advance a monotonic completed-unit count and must never overwrite a final result. Reserve each external model or media call under the same lease immediately before invoking it, renew the lease atomically, and enforce a separate bounded call counter.

**Why:** Saving internal nodes without their visible snapshot leaves completed work unavailable after interruption; saving snapshots separately creates crash gaps. Process-level worker identities and status-only checks also let expired runners write after recovery or make duplicate billable external calls that can no longer be persisted. A transaction can pass its initial lease check, block on another row, and outlive the lease; PostgreSQL `now()` still reports the transaction start time and will not detect that expiry.

**How to apply:** Use this for long document, media, import, or synthesis jobs. Reconstruct snapshots from durable units without extra model calls, reserve bounded retry capacity for interrupted calls, and keep lease recovery running independently of in-flight work.