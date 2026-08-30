---
name: Podcast series boundaries
description: Durable rules for partitioning and delivering SMALL DOC and BIG DOC Podcast output.
---

Podcast output is a series of independent episodes. Build one canonical source stream in document order, split it into consecutive blocks of at most 2,500 whitespace-delimited words, and make the final remainder its own episode. Never expose a combined long-form audio player or MP3.

**Why:** Internal BIG DOC processing chunks overlap and are not user-facing episode boundaries, while generating one continuous recording is impractical for book-length sources.

**How to apply:** Filter BIG DOC selections first, remove overlap by source offsets, then partition the resulting stream. Persist, play, and download each episode independently. SMALL DOC must use the same partition rule; private temporary audio should be fetched with the anonymous workspace authorization and played through browser blob URLs.