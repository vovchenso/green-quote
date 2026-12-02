# GreenQuote

A solar financing pre-qualification app. A signed-in user enters their consumption and system size and gets back:

- a system price
- a risk band (A/B/C)
- three loan offers (5, 10 and 15 years) with monthly payments

Users see their own quotes. Admins can see and filter everyone's quotes.

Built with Next.js 16 (App Router and route handlers), Auth.js v5, Postgres 17, Drizzle ORM, Zod, pino and Tailwind. Tests use Vitest and Playwright; linting and formatting use oxlint and oxfmt.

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

- **Integration tests** need the `db` container running. They create and migrate a separate `greenquote_test` database (`TEST_DATABASE_URL`) and truncate it between tests. Route handlers are called directly. Only `src/lib/auth/current-user.ts`, the single wrapper around Auth.js, is mocked, so the real authorization guards still run.
- **E2E tests** build and start the app, and use the seeded demo user. Run `pnpm db:migrate && pnpm db:seed` first, and `pnpm exec playwright install chromium` once.

## Project structure

```
src/
  app/                 pages and API route handlers (thin: parse → call service → respond)
    api/quotes/        POST/GET /api/quotes, GET /api/quotes/:id
    api/auth/          Auth.js handlers + POST /api/auth/register
    api/health/        liveness + DB check
    quotes/, admin/    "My quotes", quote form/results, admin view
  components/          presentational components (Field, QuoteResult, QuotesTable, Nav)
  lib/
    pricing.ts         pure pricing model (price, band, APR, amortization)
    validation.ts      zod schemas shared by browser and API
    quotes/            quote service (the only code that touches quotes), mapper, types
    users/             registration and credential checks
    auth/              Auth.js config, current-user wrapper, guards, password hashing
    db/                Drizzle client, schema, migrator, seed
    http.ts, errors.ts withLogging wrapper, error → JSON mapping
    logger.ts          pino (JSON to stdout, secrets redacted)
  proxy.ts             redirects signed-out visitors (UX only)
drizzle/               generated SQL migrations
scripts/               migrate/seed entrypoints
tests/unit, tests/integration, tests/e2e
```

API reference: [docs/api.md](docs/api.md). Design notes: [docs/superpowers/specs](docs/superpowers/specs).

## Design decisions and trade-offs

**Domain**

- **Pricing is pure and separate.** `lib/pricing.ts` has no I/O. It is unit-tested at the band boundaries and against known amortization values. Money is computed in floating point and rounded to cents once per value. That is accurate enough at these magnitudes, and simpler than a decimal library.
- **Currency is EUR.** The API returns numbers in euros with `currency: "EUR"`; the UI formats them with the `en-IE` locale.
- **Down payment must be less than the system price.** A quote with nothing to finance has no meaningful offers, so the API rejects it with a field error.
- **The result is stored as a snapshot.** Offers are stored as `jsonb` on the quote, alongside the price, principal and band. Old quotes stay exactly as quoted even if the pricing rules change. This keeps the schema to the two tables the brief asked for.

**Authorization**

- **One place decides access.** API routes and server-component pages both go through `lib/quotes/service.ts`, which takes the signed-in `viewer` and scopes every query by it. Pages call the service directly (the usual App Router pattern) instead of calling the HTTP API.
- **Someone else's quote returns 404,** not 403, so the API doesn't reveal which ids exist. Ids are UUIDs.
- **`proxy.ts` is a convenience, not security.** It only checks that a session cookie is present and redirects to sign-in. The real checks run in every handler and page (`requireUser`, `requirePageAdmin`, …).

**Auth**

- **Auth.js v5 with JWT sessions.** The email/password provider requires the JWT strategy. The JWT cookie identifies the user, but `getCurrentUser()` re-reads the user row on each request (one primary-key lookup, cached per request). A deleted account is therefore signed out and role changes apply immediately, instead of trusting a role baked into a long-lived token. Auth.js v5 is still published as a beta, but it is the documented approach for the App Router.

**Operations**

- **Observability.** Route handlers are wrapped in `withLogging`, which logs each request with a request id, status and duration as pino JSON, and logs unhandled errors with their stack. Domain events such as `quote.created` and `user.registered` are logged too. Passwords and cookies are redacted.
- **The health check touches the database.** That's slightly more than a pure liveness probe, but it's what you want for `docker compose` and simple uptime checks. It returns 503 when Postgres is down.

## What I'd do next

- **OIDC / Keycloak** as a second Auth.js provider (the session wrapper keeps that change local).
- **Rate limiting** on sign-in and registration, and an account lockout policy.
- **Amortization schedule and PDF export** for a quote.
- **An OpenAPI spec** generated from the Zod schemas, with a rendered docs page.
- **Pagination and sorting** for the quote lists.
- **A CI pipeline** running `pnpm check`, the integration tests (with a Postgres service) and the E2E test.
- **Server-side caching of reads** once traffic justifies it.
- **Session revocation** (e.g. a token version column) so "sign out everywhere" is possible.
