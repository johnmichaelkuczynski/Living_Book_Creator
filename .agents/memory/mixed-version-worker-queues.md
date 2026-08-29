---
name: Mixed-version worker queues
description: Compatibility rule for shared databases when development and published background workers can run different code versions.
---

New background-job kinds must enter internal queue and running states that older deployed workers do not recognize or claim. Keep those states private by mapping them to ordinary queued/running statuses in user-facing APIs.

**Why:** Development and published processes can temporarily share the same database while running different worker versions. A legacy worker that claims every generic queued job can silently process a new job kind with the wrong pipeline.

**How to apply:** Whenever adding a worker-dispatched function type, verify mixed-version claim behavior, lease recovery, concurrency accounting, control actions, and the production startup bundle before treating local success as sufficient.