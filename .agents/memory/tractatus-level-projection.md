---
name: Tractatus level projection
description: The non-obvious rule for deriving reliable cumulative Tractatus Tree levels.
---

Generate one canonical numbered proposition hierarchy, then derive every displayed level
mechanically from numbering depth. Never ask a model to generate each cumulative level
independently. A root such as `1.0` has display depth 1; `1.1` has display depth 2;
`1.1.1` has display depth 3.

Every numbered proposition must be a source-backed assertion. The assertions must form a semantic
hierarchy: broad governing assertions use roots such as `1.0`; subordinate assertions use `1.1`,
`1.1.1`, and deeper numbers. A flat list of root assertions is not a Tractatus Tree. Category
headings, preservation counts, bare terms, and entity names are not assertion nodes.
Semantic parent selection must be free to reorder claims; extraction, category, or alphabetical
order must never prevent a later-listed governing assertion from becoming an earlier parent.

Do not impose a simplistic grammar filter. Valid assertion nodes may begin with contextual phrases
such as “This process,” “It is said,” or “Consider,” as shown in the authoritative example.

**Why:** The user supplied an authoritative six-level example: each level retains every earlier
assertion verbatim and adds assertions one numbering depth deeper under semantically related parents.
Independent level generation risks metadata nodes, omissions, paraphrased parents, and inconsistent
numbering; flattening every assertion to a root destroys the tree.

**How to apply:** Preserve one canonical statement per number. A displayed level contains every
canonical statement at or above its allowed depth, which guarantees verbatim cumulative levels.
Structural correction and retry stay internal; never expose implementation-validator language
as if it explained the source document.