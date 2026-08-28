---
name: Tractatus level projection
description: The non-obvious rule for deriving reliable cumulative Tractatus Tree levels.
---

Generate one canonical numbered proposition hierarchy, then derive every displayed level
mechanically from numbering depth. Never ask a model to generate each cumulative level
independently. A root such as `1.0` has display depth 1; `1.1` has display depth 2;
`1.1.1` has display depth 3.

**Why:** Treating both `1.0` and `1.1` as the same depth placed subdivisions in Level 1.
Separately generated levels also risk omissions, paraphrased parents, and inconsistent numbering.
The user explicitly confirmed that the corrected canonical-hierarchy result is the desired
Tractatus Tree behavior.

**How to apply:** Preserve one canonical statement per number. A displayed level contains every
canonical statement at or above its allowed depth, which guarantees verbatim cumulative levels.
Structural correction and retry stay internal; never expose implementation-validator language
as if it explained the source document.