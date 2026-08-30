---
name: Podcast episode recovery
description: Durable retry and mixed-worker rules for progressive Podcast Series generation.
---

When a Podcast Series episode fails because of malformed model output or a temporary model/speech error, retry only that episode. Never discard or regenerate episodes already committed as completed checkpoints.

**Why:** Long series can fail late because one provider response is malformed or temporarily unavailable. Treating that as a terminal whole-series failure strands valid completed episodes and forces unnecessary regeneration.

**How to apply:** Use bounded per-stage attempts with increasing delays and persistent model/audio call ceilings. Check pause/cancel after provider failures and resolve terminal state atomically. Version retry-capable private queue states so older workers cannot claim them.