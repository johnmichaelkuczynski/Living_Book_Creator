---
name: Big Doc durability
description: Non-obvious rules for resumable synthesis checkpoints, transitive preservation, and anonymous workspace continuity.
---

Hash resumable synthesis inputs from deterministic, bounded model-visible data rather than raw
serialized JSON objects.

**Why:** Database JSON round-trips can reorder object keys. Hashing raw serialization made unchanged
immutable checkpoints appear different after retry.

**How to apply:** Version checkpoint keys when the hashing contract changes. Include every actual
model input in the hash, and reconstruct a deterministic field order before hashing.

Treat second-pass maps as refinements of first-pass maps, not replacements. Claims, terms, entities,
assertions, assumptions, source references, and typed preservation-ledger entries must be merged
mechanically and propagated through every synthesis order.

**Why:** Model-generated JSON can omit or reshape valid first-pass material even when prompted not
to. Prompt compliance is not a preservation guarantee.

**How to apply:** Keep transitive closures and preservation unions server-side; expose only bounded
views to later model calls, then verify final root reachability against the complete merged claims.

Big Doc anonymous ownership must not depend solely on the app's memory-backed visitor session.

**Why:** A server restart can rotate that generic session even while the browser still owns durable
Big Doc records.

**How to apply:** Use a separate high-entropy browser workspace capability with a durable,
HttpOnly-cookie fallback. Verify continuity with a true in-place reload in the same browser context.