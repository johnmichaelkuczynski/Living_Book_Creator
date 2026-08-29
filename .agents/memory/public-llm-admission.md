---
name: Public LLM admission
description: Safety requirements for anonymous workflows that enqueue durable, model-backed work.
---

Anonymous access must have a hard per-job model-call budget plus a non-forgeable, persistent global admission budget. Per-workspace quotas alone are insufficient because clients can create new workspace tokens, and client-supplied forwarding headers are not identity.

**Why:** A document pipeline can amplify one accepted source into many mapping and synthesis calls. Without both bounds, an attacker can create fresh tokens or spoof headers to enqueue unbounded database and model work.

**How to apply:** Cap chunks or equivalent model work before persistence and again before enqueueing. Gate expensive admissions with atomic database counters shared by all workspaces and instances; derive any client address only from a configured trusted-proxy boundary.

Service-wide running-work limits must also be enforced as database invariants, not only in the current worker implementation.

**Why:** Development and previously published instances may share the external database during a rollout. Older workers can ignore a newer application-level claim lock and violate the intended cap.

**How to apply:** Serialize every database transition into the running state and refuse transitions beyond the cap. Keep the invariant continuously installed while replacing its function so startup does not create an enforcement gap.