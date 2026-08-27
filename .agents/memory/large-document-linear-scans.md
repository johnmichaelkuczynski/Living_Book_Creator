---
name: Large-document linear scans
description: Scaling rule for exact segmentation and counting on multi-million-word inputs.
---

Avoid lazy whole-document paragraph regular expressions and whole-text token arrays for very large documents. Use single-pass boundary and token scans while preserving exact source offsets.

**Why:** At multi-million-word scale, regex backtracking and materializing every token can create severe latency and memory growth even when the final segment count is modest.

**How to apply:** Any ingestion, counting, chunking, or virtualization path intended for book-scale text should scan incrementally, retain only bounded working state, and verify exact reconstruction from stored offsets.