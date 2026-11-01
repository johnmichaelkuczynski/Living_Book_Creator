---
name: Whole-source analysis evidence
description: Distinguish forwarding all source text from recovering all substantive content, and keep quotations source-derived.
---

Never treat a character count, valid JSON, or a prompt saying “exhaustive” as proof that a long-document result includes later material. Whole-document functions must not silently analyze a prefix, and a later-segment failure must not be presented as a completed opening-only result.

**Why:** Live extraction can return only opening claims even when the entire input was supplied and the response is structurally valid. Input forwarding and semantic recovery are different properties.

**How to apply:** Test distinctive substantive claims from the beginning, middle, and end. Label input-volume diagnostics as input/source processing, not certified semantic coverage. Keep unverified completeness explicit.

For supporting quotations, have the model select identifiers for exact source passages, then copy those passages programmatically.

**Why:** Asking a model to copy “verbatim” still produced altered punctuation and spelling. Source identifiers avoid generative changes to quotation text.

**How to apply:** Preserve exact source slices, reject unknown evidence identifiers, and validate semantic support separately from exact-text provenance.

Do not impose quotation-copying or lexical-overlap requirements on an abstractive summary's prose.

**Why:** Correct summaries naturally add grammar and restate reasoning; literal and word-overlap gates rejected substantive paraphrases while doing little to distinguish genuine arguments from generic topic descriptions.

**How to apply:** Validate bounded source forwarding and substantive claim/summary structure, then inspect actual claims from the beginning, middle, and end. Exact quotation provenance is a separate requirement from paraphrase quality.

When identifying a work's main thesis, give an explicitly stated concluding argument appropriate weight rather than defaulting to the opening definition.

**Why:** A synthesis of sequential summaries overemphasized a preliminary distinction and missed the author's explicit final position.

**How to apply:** Include the source's stated conclusion as evidence alongside the whole-work analyses; do not let contents pages or trailing notes substitute for it.

Exact quotations and paired claims do not establish a dialectical contradiction. Check endorsement, attribution, quantification, scope, and surrounding argument before treating a pair as incompatible.

**Why:** Real-source generation mislabeled compatible definitions and applications, rejected hypotheses, and different scopes as contradictions. A second model pass could repeat an erroneous candidate rationale even when instructed to reject it; structural validation and mocked completions did not establish logical accuracy.

**How to apply:** Independently assess pairs against full local context, without supplying a previous candidate's rationale as authority. Test real positive and negative cases, including definitions versus instances and reductio assumptions. Do not describe a rewritten generator as fixed when real-source semantic checks still fail; surface validation failures instead of returning opening-only or unverified results.

Distinguish source chapter headings from suggested sections inferred from content. Keep contents-page copies separate from body chapters, and never present inferred divisions as original chapter boundaries.

**Why:** The user wants detailed summaries of a chosen actual chapter or section, not another contents-page description. Unheaded texts require useful divisions without inventing source structure.

**How to apply:** Label the provenance of divisions, retain all intervening source text, and summarize the complete selected span in order. Source previews and summaries must interpret boundaries against the same text representation.
