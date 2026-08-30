---
name: Progressive result checkpoints
description: Durability rule for long jobs that must expose completed work before final synthesis.
---

Commit each completed work unit and its user-visible partial snapshot in the same transaction. Fence that transaction with a unique per-claim lease token, an unexpired lease, active status, and no pause/cancel request. Partial updates must advance a monotonic completed-unit count and must never overwrite a final result.

**Why:** Saving internal nodes without their visible snapshot leaves completed work unavailable after interruption; saving snapshots separately creates crash gaps. Process-level worker identities and status-only checks also let expired runners write after recovery.

**How to apply:** Use this for long document, media, import, or synthesis jobs. Reconstruct snapshots from durable units without extra model calls, reserve bounded retry capacity for interrupted calls, and keep lease recovery running independently of in-flight work.