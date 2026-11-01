---
name: Drizzle security upgrades
description: Compatibility constraints when remediating Drizzle ORM and Drizzle Kit advisories in this project.
---

Keep the ORM on a patched release, but retain the Zod 3-compatible Drizzle Zod line while the application imports Zod 3. Constrain the obsolete esbuild nested under Drizzle Kit's legacy loader to a patched esbuild release.

**Why:** The newer Drizzle Zod line emits Zod 4 schema types, which are incompatible with this application's Zod 3 type inference. Current Drizzle Kit can still install a legacy loader with an independently vulnerable esbuild.

**How to apply:** During future Drizzle upgrades, verify TypeScript schema inference and inspect the complete nested esbuild tree; do not assume upgrading only the direct Drizzle packages removes the transitive advisory.