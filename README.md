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
docker compose up --build
```

Open http://localhost:3000. The app container runs migrations and the seed on every start; both are safe to repeat.

If ports 3000 or 5432 are already taken on your machine, set `APP_PORT` / `DB_PORT` in `.env` (and update the port in `DATABASE_URL` / `TEST_DATABASE_URL` for local development). Compose sets `AUTH_URL` from `APP_PORT` so sign-in redirects point at the published address.

| Account              | Email            | Password     |
| -------------------- | ---------------- | ------------ |
| Admin                | `admin@test.com` | `admin12345` |
| Demo user (2 quotes) | `demo@test.com`  | `demo12345`  |

Passwords come from `ADMIN_PASSWORD` and `DEMO_PASSWORD`.

## Local development

```bash
cp .env.example .env
docker compose up -d db   # Postgres only
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev                  # http://localhost:3000
```

Useful scripts:

| Script                                         | What it does                                                   |
| ---------------------------------------------- | -------------------------------------------------------------- |
| `pnpm dev` / `pnpm build` / `pnpm start`       | Next.js                                                        |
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
- **E2E tests** build and start the app, and use the seeded demo user. Run `pnpm db:migrate && pnpm db:seed` first, and `pnpm exec playwright install chromium` once.

## Project structure

```
src/
  app/                   routes only: pages and API handlers (thin: parse → call feature → respond)
    api/quotes/          POST/GET /api/quotes, GET /api/quotes/:id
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
    db/                  Drizzle client, schema, migrator, seed
    env.ts               validated server configuration
    http.ts, errors.ts   withLogging wrapper, error → JSON mapping
    logger.ts            pino (JSON to stdout, secrets and SQL params never logged)
    api-client.ts        browser helper for calling the JSON API
    validation.ts        shared zod building blocks (email, name, field errors)
  instrumentation.ts     validates env when the server starts
  proxy.ts               redirects signed-out visitors (UX only)
drizzle/                 generated SQL migrations
scripts/                 migrate/seed entrypoints
tests/unit, tests/integration, tests/e2e
```

Server-side modules (database, auth, services, logging) start with `import "server-only"`, so importing one from a client component fails the build.

API reference: [docs/api.md](docs/api.md). Design notes: [docs/superpowers/specs](docs/superpowers/specs).

## Design decisions and trade-offs

**Domain**

- **Pricing is pure and separate.** `features/quotes/pricing.ts` has no I/O. It is unit-tested at the band boundaries and against known amortization values. Money is computed in floating point and rounded to cents once per value. That is accurate enough at these magnitudes, and simpler than a decimal library.
- **Currency is EUR.** The API returns numbers in euros with `currency: "EUR"`; the UI formats them with the `en-IE` locale.
- **Down payment must be less than the system price.** A quote with nothing to finance has no meaningful offers, so the API rejects it with a field error.
- **The result is stored as a snapshot.** Offers are stored as `jsonb` on the quote, alongside the price, principal and band. Old quotes stay exactly as quoted even if the pricing rules change. This keeps the schema to the two tables the brief asked for.

**Authorization**

- **One place decides access.** API routes and server-component pages both go through `features/quotes/service.ts`, which takes the signed-in `viewer` and scopes every query by it. Pages call the service directly (the usual App Router pattern) instead of calling the HTTP API.
- **Someone else's quote returns 404,** not 403, so the API doesn't reveal which ids exist. Ids are UUIDs.
- **`proxy.ts` is a convenience, not security.** It only checks that a session cookie is present and redirects to sign-in. The real checks run in every handler and page (`requireUser`, `requirePageAdmin`, …).

**Auth**

- **Auth.js v5 with JWT sessions.** The email/password provider requires the JWT strategy. The JWT cookie identifies the user, but `getCurrentUser()` re-reads the user row on each request (one primary-key lookup, cached per request). A deleted account is therefore signed out and role changes apply immediately, instead of trusting a role baked into a long-lived token. Auth.js v5 is still published as a beta, but it is the documented approach for the App Router.

**PDF export**

- **Rendered on the server with `@react-pdf/renderer`.** `GET /api/quotes/:id/pdf` reuses `getQuote`, so the PDF has the same access rules as the JSON endpoint. It's pure JavaScript, with no headless browser, so the Docker image barely grows (Next keeps the package out of its bundle by default). The layout lives in `features/quotes/pdf/quote-document.tsx` and uses the same formatters as the page.
- **Embedded font.** The built-in PDF fonts have no width for "€", which made it overlap the next digit. The PDF embeds Inter (SIL Open Font License, included next to the font files), and `next.config.ts` lists those files in `outputFileTracingIncludes` so the standalone build ships them.

**Operations**

- **Observability.** Route handlers are wrapped in `withLogging`, which logs each request with a request id, status and duration as pino JSON, and logs unhandled errors with their stack. Domain events such as `quote.created` and `user.registered` are logged too. Passwords and cookies are redacted.
- **Configuration is validated at startup.** `lib/env.ts` checks `DATABASE_URL`, `AUTH_SECRET` and `LOG_LEVEL` with Zod when the server starts and lists every invalid variable. Only the Docker build step sets `SKIP_ENV_VALIDATION`, because secrets exist only at runtime.
- **The health check touches the database.** That's slightly more than a pure liveness probe, but it's what you want for `docker compose` and simple uptime checks. It returns 503 when Postgres is down.

## What I'd do next

- **OIDC / Keycloak** as a second Auth.js provider (the session wrapper keeps that change local).
- **Rate limiting** on sign-in and registration, and an account lockout policy.
- **An amortization schedule** for a quote, on the results page and in the PDF.
- **An OpenAPI spec** generated from the Zod schemas, with a rendered docs page.
- **Pagination and sorting** for the quote lists.
- **A CI pipeline** running `pnpm check`, the integration tests (with a Postgres service) and the E2E test.
- **Server-side caching of reads** once traffic justifies it.
- **Session revocation** (e.g. a token version column) so "sign out everywhere" is possible.
