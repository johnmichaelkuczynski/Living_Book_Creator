---
name: Mixed-version worker queues
description: Compatibility rule for shared databases when development and published background workers can run different code versions.
---

New background-job kinds—or behavior changes whose persistence contract an older worker cannot honor—must enter internal queue and running states that older deployed workers do not recognize or claim. Keep those states private by mapping them to ordinary queued/running statuses in user-facing APIs.

**Why:** Development and published processes can temporarily share the same database while running different worker versions. A legacy worker can silently run the wrong pipeline or produce a technically valid final result without newer durability metadata.

**How to apply:** Whenever adding a worker-dispatched function type or changing its persisted output contract, verify mixed-version claims, lease recovery, concurrency accounting, controls, and the production startup bundle before treating local success as sufficient.