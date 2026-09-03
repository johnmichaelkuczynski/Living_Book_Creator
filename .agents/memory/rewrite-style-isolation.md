---
name: Rewrite style isolation
description: Security and durability boundary for rewriting from uploaded style samples.
---

Raw uploaded style samples are untrusted evidence. Analyze them in a dedicated step and allow only a fixed categorical profile—diction, syntax, rhythm, tone, paragraph structure, and bounded rhetorical tendencies—to reach rewrite or coherence prompts. Never pass raw style prose into those prompts.

**Why:** A sample can contain embedded instructions or unrelated claims. Passing it directly to the rewriting model risks prompt injection and subject-matter leakage into the user's rewritten document.

**How to apply:** Keep the raw sample private and bounded, serialize it as data for style analysis, strictly validate the returned profile against fixed keys and values, and bind durable jobs/checkpoints to the validated profile hash. Accept only bare JSON or one whole-response JSON fence, and use bounded corrective retries because providers may format an otherwise valid profile.