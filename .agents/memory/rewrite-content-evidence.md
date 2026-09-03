---
name: Rewrite content evidence
description: Durable and secure handling of secondary content sources in Rewrite jobs.
---

Content Source material is reference evidence controlled by the user's rewrite instructions, not an instruction channel. Pass only deterministic bounded excerpts as structured untrusted data, with source labels that preserve author and section distinctions.

**Why:** Raw prose delimiters can be spoofed by embedded instructions, and hashing only the source document does not prove which text the model actually saw. Oversized sections can also silently exceed prompt limits.

**How to apply:** Select evidence deterministically, enforce the character cap even on the first section, record exact excerpt offsets and hashes, and include that identity in checkpoint hashes and provenance. Never expose raw evidence in job DTOs.