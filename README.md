# GreenQuote

A solar financing pre-qualification app. A signed-in user enters their consumption and system size and gets back:

- a system price
- a risk band (A/B/C)
- three loan offers (5, 10 and 15 years) with monthly payments

Users see their own quotes and can download any of them as a PDF. Admins can see and filter everyone's quotes.

Built with Next.js 16 (App Router and route handlers), Auth.js v5, Postgres 17, Drizzle ORM, Zod, pino, Tailwind and `@react-pdf/renderer`. Tests use Vitest and Playwright; linting and formatting use oxlint and oxfmt.

## Prerequisites

- Node.js 24 and pnpm (`corepack enable`)
- Docker (for Postgres, or for the whole stack)

## Quick start (Docker)

```bash
cp .env.example .env
# set AUTH_SECRET in .env, e.g. to the output of: openssl rand -base64 32
# and choose an ADMIN_PASSWORD (there is no default)
docker compose up --build
```

Open http://localhost:3000. Before the app starts, a one-off `migrate` service runs `pnpm db:migrate` and `pnpm db:seed` (both safe to repeat); the app container waits for it to finish.

If ports 3000 or 5432 are already taken on your machine, set `APP_PORT` / `DB_PORT` in `.env` (and update the port in `DATABASE_URL` / `TEST_DATABASE_URL` for local development). Compose sets `AUTH_URL` from `APP_PORT` so sign-in redirects point at the published address; an `AUTH_URL` in `.env` overrides that, so keep the two in step if you set both.

| Account              | Email            | Password              |
| -------------------- | ---------------- | --------------------- |
| Admin                | `admin@test.com` | your `ADMIN_PASSWORD` |
| Demo user (2 quotes) | `demo@test.com`  | `demo12345`           |

Passwords come from `ADMIN_PASSWORD` and `DEMO_PASSWORD` and are set only when the seed first creates the accounts; later runs leave existing users alone, so a changed password survives a redeploy.

## Local development

```bash
cp .env.example .env      # then set AUTH_SECRET (openssl rand -base64 32) and ADMIN_PASSWORD
docker compose up -d db   # Postgres only
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev                  # http://localhost:3000
```

Useful scripts:

| Script                                         | What it does                                                   |
| ---------------------------------------------- | -------------------------------------------------------------- |
| `pnpm dev` / `pnpm build` / `pnpm start`       | Next.js (`pnpm start` needs `AUTH_URL`, see `.env.example`)    |
| `pnpm db:generate`                             | Generate a SQL migration after changing `src/lib/db/schema.ts` |
| `pnpm db:migrate` / `pnpm db:seed`             | Apply migrations / seed the admin and demo data                |
| `pnpm lint` / `pnpm format` / `pnpm typecheck` | oxlint / oxfmt / `tsc`                                         |
| `pnpm check`                                   | Lint, format check, typecheck and unit tests                   |

## Tests

```bash
pnpm test        # unit: pricing, validation, mapping, formatting, HTTP helpers
pnpm test:int    # integration: API route handlers against a real Postgres
pnpm test:e2e    # Playwright: sign in → request quote → see offers
```

- **Integration tests** need the `db` container running. They create and migrate a separate `greenquote_test` database (`TEST_DATABASE_URL`) and truncate it between tests. Route handlers are called directly. Only `src/features/auth/current-user.ts`, the single wrapper around Auth.js, is mocked, so the real authorization guards still run.
- **E2E tests** build and start the app against their own `greenquote_e2e` database, which `tests/e2e/setup-db.mts` creates, migrates, empties and seeds before every run, so they never touch your dev data. They need the `db` container running; run `pnpm exec playwright install chromium` once.

## Project structure

```
src/
  app/                   routes only: pages and API handlers (thin: parse → call feature → respond)
    api/quotes/          POST/GET /api/quotes, GET /api/quotes/:id, GET /api/quotes/:id/pdf
    api/auth/            Auth.js handlers + POST /api/auth/register
    api/health/          liveness + DB check
    quotes/, admin/      "My quotes", quote form/results, admin view
  features/              domain code, grouped by feature
    quotes/              pricing model, schema, service (the only code that touches quotes),
                         mapper, types, components/ (QuoteResult, QuotesTable),
                         pdf/ (PDF layout, renderer, embedded font)
    auth/                Auth.js config, session guards, users service, password hashing,
                         schemas, safe post-login redirects, client sign-in helper
  components/            shared UI: form/ (Field, FormAlert), nav/ (Nav, NavLinks)
  hooks/                 shared client hooks (useSubmitState)
  lib/                   shared infrastructure, no domain rules
    db/                  Drizzle client and schema
    env.ts               validated server configuration
    http.ts, errors.ts   withLogging wrapper, error → JSON mapping
    logger.ts            pino (JSON to stdout, secrets and SQL params never logged)
    api-client.ts        browser helper for calling the JSON API
    validation.ts        shared zod building blocks (email, name, field errors)
  instrumentation.ts     validates env when the server starts
  proxy.ts               redirects signed-out visitors (UX only)
drizzle/                 generated SQL migrations
scripts/                 seed.mts: the seed data and its entrypoint
tests/unit, tests/integration, tests/e2e
```

Server-side modules (database, auth, services, logging) start with `import "server-only"`, so importing one from a client component fails the build.

API reference: [docs/api.md](docs/api.md).
