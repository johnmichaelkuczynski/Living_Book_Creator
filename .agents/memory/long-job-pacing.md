---
name: Long-job pacing
description: Durable automatic pacing rules for section-based BIG DOC analysis jobs.
---

BIG DOC Tractatus Tree, Study Guide, and Rewrite jobs must pause automatically after each 10 completed selected source sections: 30 seconds at 10, 30, 50, and other non-20 multiples; 60 seconds at 20, 40, 60, and every 20-section multiple. The 60-second break replaces, rather than adds to, the 30-second break.

**Why:** Very large books can require hundreds of model operations. Durable pacing reduces sustained pressure while preserving progress and automatic continuation.

**How to apply:** Base thresholds on durably checkpointed source-section work, not model-call progress or synthesis groups. Persist the wake-up deadline, release the worker lease, protect private queue states from mixed-version workers, and exclude Podcast episode processing.