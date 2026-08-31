---
name: BIG DOC Rewrite coherence
description: The cross-section context required for independently checkpointed BIG DOC rewrites.
---

BIG DOC Rewrite must create one durable global coherence plan from the complete canonical selection before rewriting individual sections. Every section rewrite receives that shared plan and the ending of the preceding rewritten section.

**Why:** Independent section calls without shared structure produced disconnected summaries and did not match SMALL DOC Rewrite, which uses a whole-text structural outline for coherence.

**How to apply:** Preserve independent immutable section checkpoints and restart recovery, but never let a new Rewrite worker process sections without the job-level coherence plan. Version-fence queue states when changing this requirement so older workers cannot bypass it.