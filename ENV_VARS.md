# Coolify production configuration

Set these in Coolify's **runtime environment**, not Docker build arguments. No
credentials are needed to build the image. Never put real values in Git or in
the Dockerfile.

## Variables read by the application and entrypoint

| Variable | Required to start? | Expected value / behavior |
| --- | --- | --- |
| `DATABASE_URL` | **Yes** | Standard PostgreSQL connection URI, e.g. `postgresql://app_user:REPLACE_PASSWORD@postgres:5432/livingbook`. Use the Coolify database's internal hostname on the same Docker network. External services may require `?sslmode=require` or a verified TLS configuration in the URI. Not an HTTP URL or a provider API key. |
| `PUBLIC_BASE_URL` | **Yes in production** | Public HTTPS origin, e.g. `https://books.example.com`. No path, credentials, query, or fragment. A trailing slash is accepted. Match the domain routed by Traefik. |
| `NODE_ENV` | Docker sets it | `production`. Local development uses `development`. |
| `PORT` | No | Container HTTP listener, default `5000`, bound to `0.0.0.0`. Keep `5000` in Coolify and route Traefik to this port. Not `443`: Traefik terminates TLS. |
| `JOB_DATABASE_URL` | No | Optional **separate standard PostgreSQL URI** for Big Docs, Super Functions, and chapter admission records. Use this to preserve an existing separate job database. Otherwise these features share `DATABASE_URL`. |
| `NEON_DATABASE_URL` | No | Deprecated compatibility alias for the existing external job database, used only when `JOB_DATABASE_URL` is unset. It uses the standard PostgreSQL driver, not a Neon/Replit API. For new deployments use `JOB_DATABASE_URL`; do not copy an old job database into a different database merely to rename this variable. |
| `WORKERS_ENABLED` | No | Defaults to enabled. Set exactly `false` to disable background Big Docs/Super Functions workers for maintenance or isolated startup checks. Leave enabled for normal book processing. |
| `DB_BOOTSTRAP` | No | Entrypoint defaults to `true`: create missing core tables using `schema.sql`, transactionally and under an advisory lock. Set `false` only for an already-provisioned core schema. Existing tables/data are not dropped or replaced; this is not a general schema-upgrade migration tool. |
| `OPENAI_API_KEY` | No | OpenAI API key. Required only when using OpenAI-backed summaries, rewrites, trees, and other OpenAI features. Client initialization is lazy; a missing key produces a feature-specific error, not a startup crash. |
| `ANTHROPIC_API_KEY` | No | Anthropic credential, only for that provider's features. |
| `XAI_API_KEY` | No | xAI credential, only for Grok features. |
| `DEEPSEEK_API_KEY` | No | DeepSeek credential, only for that provider. |
| `PERPLEXITY_API_KEY` | No | Perplexity credential, only for that provider. |
| `VENICE_API_KEY` | No | Venice credential, only for that provider. |
| `AZURE_SPEECH_KEY` | No | Azure Speech credential, needed together with its region for audio generation. |
| `AZURE_SPEECH_REGION` | No | Region such as `eastus`, paired with `AZURE_SPEECH_KEY`. |
| `SENDGRID_API_KEY` | No | SendGrid credential, only for email features. |

The diagnostics endpoint also checks the provider variables above by name.
There are no required client-side `VITE_*` variables: frontend API calls are
same-origin and relative.

The local smoke-test launcher forwards standard operating-system `PATH` and
`HOME` to its child process; these are not application credentials or Coolify
configuration requirements.

`SESSION_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and Stripe keys are
**not read by the current application**. It has anonymous workspace bearer
tokens and workspace cookies, not Express sessions, OAuth callbacks, or Stripe
initialization. Do not invent values for unused integrations.

## Coolify / Traefik checklist

1. Choose the repository's root **Dockerfile** build pack and `main` branch.
   The `node:22-bookworm-slim` image supports linux/arm64; no amd64 platform is
   hardcoded. Build on your ARM64 server, or use
   `docker buildx build --platform linux/arm64 --load -t livingbook .` on a
   builder with ARM64 emulation.
2. Configure the HTTPS domain, `PUBLIC_BASE_URL`, `DATABASE_URL`, and, if
   applicable, `JOB_DATABASE_URL`. Database credentials need schema/table and
   function creation privileges; job workers create their own additive schema.
   Back up an existing database before any deployment.
3. Set the internal port to **5000**. Do not expose the app's HTTP port directly
   to the Internet. Traefik must set `X-Forwarded-Proto: https` and forward the
   original host. The app trusts exactly one proxy hop.
4. Enable the Docker healthcheck or use `/api/health/ready`. It checks both
   configured databases. `/api/health/live` checks only that the process serves
   requests. Allow at least 60 seconds for first startup/schema provisioning.
5. Allow long book requests in your reverse proxy timeouts; some synchronous
   chapter/analysis requests can take several minutes. Background workers must
   remain enabled for durable jobs.
6. Persist `/app/downloads`, `/app/uploads`, and `/app/outputs` if generated files
   must survive replacement. Mounts must be writable by the image's `node` user
   (UID/GID 1000). Durable job/source records are in PostgreSQL, but the existing
   Small Docs anonymous workspace/document/chat maps remain process-local.
   Those maps do not become persistent merely by mounting a directory; keep a
   single app instance and expect that transient Small Docs state to reset on
   restart. This deployment preparation does not silently replace its storage.

Production workspace cookies are `Secure`, `HttpOnly`, and `SameSite=Lax`.
There is no Express-session middleware to configure with `proxy: true`, nor an
OAuth callback to construct/save/redirect. If OAuth is added later, its callback
must be built from `PUBLIC_BASE_URL`, failures logged, and sessions saved before
redirecting; it must not trust a caller-controlled Host header.

## Build, start, and checks

The Docker build upgrades npm to 11, installs project dependencies exactly once
with `npm ci`, checks TypeScript, builds, and copies the same installed modules
into the runtime image. The runtime executes `npm start` after additive database
bootstrap. It includes `antiword` for legacy `.doc` uploads. Puppeteer is not a
dependency, so no browser download is performed.

For a production-process check outside Docker, configure `DATABASE_URL`, then
run `npm run build && npm run test:production`. The smoke check starts on a
temporary local port with **no optional API keys**, disables background workers,
checks static serving, creates an anonymous workspace, and checks production
cookie attributes. It does not run schema bootstrap or change saved jobs. A
read-only database readiness check is reported separately.

`npm run check:deploy` checks public registry metadata, tracked referenced
uploads, and environment documentation. `node scripts/normalize-lockfile.mjs`
canonicalizes registry metadata after dependency updates without changing
versions/integrity hashes.

When local PostgreSQL tools are available, `bash scripts/test-local-production.sh`
creates and destroys an isolated PostgreSQL cluster, checks idempotent schema
bootstrap, and verifies production startup with workers enabled and no optional
keys. It never targets the configured production or project database. The smoke
script's `--with-workers` flag is for that fresh fixture only; do not use it to
test against a database containing real queued jobs.

Docker/ARM64 image execution cannot be verified in an environment without a
Docker daemon or ARM64 runner; a local Node smoke check is not a substitute.
