---
name: Large-source archive integrity
description: Rules for preserving original large-document inputs while still using normalized canonical text for deterministic processing.
---

Archive the exact uploaded bytes separately from the versioned canonical extraction, and hash both
representations independently.

**Why:** Exact chunk coverage over normalized text does not prove that the supplied PDF, DOCX, or TXT
was preserved. Normalization can trim boundaries, rewrite whitespace, or remove control characters,
making later extraction audits impossible without the original bytes.

**How to apply:** Persist the immutable upload before compression, record its direct byte hash, then
record the extraction version and canonical-text hash. Define chunk offsets and coverage against the
canonical extraction while retaining the original archive for reproducibility and future re-extraction.