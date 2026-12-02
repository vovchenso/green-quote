# GreenQuote — Design

Date: 2026-12-02 · Source brief: `task.md`

## Intent

GreenQuote is a take-home project. A signed-in user requests a **pre-qualification quote** for a residential solar system and sees the result: the system price, a risk band and three loan offers. Reviewers grade it on correctness, documentation, testing, readability and architecture. The aim is a small app that is clearly correct and conventional, not a large one.

**Budget:** about 4 hours. **Priorities:** clean, readable code and a simple UI.

## Goals

- Every core requirement in `task.md`: quote form → API → pricing → Postgres → results page; "My quotes"; admin view with a user filter; email/password auth; authorization enforced on the server; Docker; structured logging; `/api/health`; unit and integration tests; lint/format; README; API reference.
- A git history that tells the story in small, meaningful commits.
- Domain logic (pricing, authorization) that is easy to find, pure where possible and well tested.

## Non-goals

- Keycloak or any other OAuth/IdP. Skipped by decision; the README mentions it as a next step.
- Password reset, email verification, rate limiting, editing or deleting quotes, pagination.
- A component library or design system.

## Anti-goals (failure even if it works)

- Authorization that only hides UI, or that lives only in middleware.
- Hand-rolled session or crypto code.
- Pricing logic duplicated between client and server, or buried in route handlers.
- Floating-point money values shown or stored without a defined rounding rule.
- Over-engineering: repositories over repositories, DI containers, generic abstractions with one user.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Auth.js v5 (Credentials, JWT session) + Drizzle ORM | Most conventional for Next.js. Our own code stays focused on the domain. Auth.js v5 is still published as `5.0.0-beta.x` but supports Next 16 and is the documented path for the App Router. |
| B | Auth.js + Prisma | Familiar to reviewers, but needs code generation, a heavier image and less transparent migrations. |
| C | Hand-rolled auth (bcrypt + `jose` cookie) + Drizzle | Fully visible, but adds roughly 150 lines of security-sensitive code to write, test and defend within 4 hours. |

The user picked **A**.

## Stack

- **Next.js 16** (App Router, TypeScript strict) with route handlers for the API. `output: "standalone"` for Docker.
- **Auth.js v5** (`next-auth@beta`): Credentials provider, JWT session strategy. Passwords hashed with **bcryptjs** (pure JS, so no native build in Docker).
- **Postgres 17** in Docker. **Drizzle ORM** with `drizzle-kit` SQL migrations committed in the repo.
- **Zod** for one shared input schema, used by both client and server.
- **pino** for JSON structured logs.
- **Tailwind CSS** only. No component library.
- **Vitest** for unit and integration tests. **Playwright** for one E2E test (bonus, if time allows).
- **oxlint** for linting, **oxfmt** for formatting (both from OXC, as the brief suggests), plus `tsc --noEmit` for type checking.
- **pnpm**.

## Domain rules (decided)

**Currency:** EUR everywhere. The API returns money as numbers in euros, rounded to cents. The UI formats them with `Intl.NumberFormat`.

**Input validation** (one Zod schema, `quoteInputSchema`):
- `fullName`: trimmed, 1–120 characters.
- `email`: valid email, lowercased.
- `address`: trimmed, 5–300 characters.
- `monthlyConsumptionKwh`: number, ≥ 0 and ≤ 100,000.
- `systemSizeKw`: number, > 0 and ≤ 100 (residential cap), at most 2 decimals.
- `downPayment`: optional number, ≥ 0, at most 2 decimals, defaults to 0.
- Cross-field rule: `downPayment` must be **strictly less than** `systemPrice`. A quote with nothing to finance has no offers, so the request is rejected with a field error on `downPayment`.

**Pricing** (`src/lib/pricing.ts`, pure functions, no I/O):
- `systemPrice = systemSizeKw × 1200`
- `principal = systemPrice − downPayment`
- Risk band:
  - **A** if consumption ≥ 400 **and** size ≤ 6
  - otherwise **B** if consumption ≥ 250
  - otherwise **C**
  - Note: consumption 500 with size 7 gives **B**.
- APR by band: A 6.9%, B 8.9%, C 11.9%. APRs are represented internally and in the API as **decimal fractions** (`0.069`); the UI shows `6.9%`.
- Monthly payment for each term of 5, 10 and 15 years: `M = P·r / (1 − (1 + r)^−n)`, where `r = apr / 12` and `n = years × 12`. Computed in floating point and rounded to cents once at the end (`Math.round(x * 100) / 100`). The formula needs `r > 0`, which always holds because every band has a positive APR.
- Each offer is `{ termYears, apr, principalUsed, monthlyPayment }`.

**Required unit tests (boundaries):** consumption 400 and size 6 → A; 400 and 6.01 → B; 399 and 6 → B; 250 → B; 249 → C. Payment checked against a known value (for example, €7,200 at 6.9% over 5 years). Rounding. Down payment reduces the principal.

## Data model

`users`
- `id` uuid PK (`gen_random_uuid()`)
- `email` text, unique, stored lowercased
- `full_name` text
- `password_hash` text
- `role` text enum `'user' | 'admin'`, default `'user'`
- `created_at` timestamptz

`quotes`
- `id` uuid PK. Non-guessable.
- `user_id` uuid FK → users, indexed. Always taken from the session, **never** from the request body.
- `full_name`, `email`, `address`: a snapshot of what was submitted. The form pre-fills them from the session, and the user may edit them.
- `monthly_consumption_kwh` numeric
- `system_size_kw` numeric
- `down_payment` numeric(12,2)
- `system_price` numeric(12,2)
- `principal` numeric(12,2)
- `risk_band` text `'A' | 'B' | 'C'`
- `offers` jsonb: the computed offers array, stored as returned
- `created_at` timestamptz, indexed

Drizzle `numeric` columns use `mode: "number"`, so the code works with numbers rather than strings. Storing `offers` as jsonb keeps the schema to the two tables the brief asks for. The stored result is the record of what was quoted, so it is never recomputed on read.

**Seed** (`pnpm db:seed`, idempotent upsert): one admin taken from `ADMIN_EMAIL` and `ADMIN_PASSWORD` (`.env.example` defaults to `admin@test.com` / `admin12345`). It also creates one demo user (`demo@test.com`, password from `DEMO_PASSWORD`, default `demo12345`) with two quotes, so the admin view has something to filter. Demo quotes are inserted only when that user has none, so re-running the seed creates no duplicates. The container entrypoint runs the same seed.

## Auth & authorization

- **Registration:** our own `POST /api/auth/register` with `{ fullName, email, password }`. The password must be at least 8 characters. Email is normalized to lowercase. A duplicate email returns 409. Role is always `'user'`; no client input can set it. On success the client calls `signIn("credentials")` and redirects to `/quotes/new`.
- **Login:** Auth.js Credentials `authorize()` looks up the user by email and compares the bcrypt hash. The error is the same for an unknown email and a wrong password.
- **Session:** a JWT cookie (HTTP-only, set by Auth.js) carrying `id`, `email`, `name` and `role`. Trade-off, noted in the README: a role change only takes effect after the user signs in again.
- **One module, `src/lib/auth/session.ts`,** wraps Auth.js. It exports `getCurrentUser()`, `requireUser()` and `requireAdmin()`. Every protected page and route handler calls one of these, so authorization is checked where the data is read. The single call to Auth.js `auth()` lives in `auth/current-user.ts`, which integration tests mock, so the real guards still run in tests.
- **`proxy.ts`** (the Next 16 replacement for middleware) only redirects signed-out visitors away from `/quotes*` and `/admin*`, as a UX convenience. It is **not** the security boundary.
- **Ownership:** `GET /api/quotes/:id` and the page `/quotes/[id]` return **404** when the quote belongs to someone else and the caller isn't an admin, so they don't reveal whether it exists. Signed out → 401 from the API, redirect to `/login` from pages. A non-admin calling an admin-only resource → 403. A non-admin opening the page `/admin/quotes` gets Next's `forbidden()` page (403).

## API

All responses are JSON. Errors use the shape `{ error: { code, message, fields? } }`.

| Method & path | Auth | Behavior |
|---|---|---|
| `POST /api/auth/register` | public | Creates a user. 201 / 400 / 409. |
| `/api/auth/[...nextauth]` | — | Auth.js handlers (sign-in, sign-out, session). |
| `POST /api/quotes` | user | Validates, prices, persists, returns 201 with a `Quote`. 400 includes field errors. |
| `GET /api/quotes` | user | The caller's quotes, newest first. Admins may pass `?scope=all&q=<text>` to see every user, filtered by name or email (case-insensitive substring match on the **account owner's** name or email). A non-admin passing `scope=all` gets 403. |
| `GET /api/quotes/:id` | user | One quote. Owner or admin, otherwise 404. A malformed uuid returns 404. |
| `GET /api/health` | public | Runs `SELECT 1`. Returns 200 `{ status: "ok", db: "ok" }`, or 503 with `db: "down"`. |

Normalized `Quote` response:

```json
{
  "id": "uuid", "createdAt": "ISO-8601", "currency": "EUR",
  "input": { "fullName": "", "email": "", "address": "", "monthlyConsumptionKwh": 0, "systemSizeKw": 0, "downPayment": 0 },
  "result": {
    "systemPrice": 0, "principal": 0, "riskBand": "A",
    "offers": [{ "termYears": 5, "apr": 0.069, "principalUsed": 0, "monthlyPayment": 0 }]
  }
}
```

The API reference lives in `docs/api.md`, hand-written markdown with request and response examples.

## Code structure

```
src/
  app/
    (auth)/login, (auth)/register          pages
    quotes/new        form (client component, POSTs to /api/quotes, then navigates to /quotes/[id])
    quotes/[id]       results page (server component)
    quotes            "My quotes" table (server component)
    admin/quotes      all quotes plus a search box (GET form with ?q=, server component)
    api/...           thin route handlers: parse → call service → map to HTTP
  lib/
    pricing.ts        pure pricing model
    validation.ts     zod schemas (shared client/server)
    quotes/service.ts createQuote, getQuoteForUser, listQuotes(viewer, filter); the only place that queries quotes
    quotes/mapper.ts  DB row → API Quote shape
    auth/             Auth.js config, session helpers, password hashing
    db/               drizzle client, schema, migrations, seed
    http.ts           JSON error helpers and the withLogging(handler) wrapper
    logger.ts         pino instance with redaction
  proxy.ts
```

Server components call the **service layer directly**, not the HTTP API. This is the idiomatic App Router pattern, and the service enforces scoping with a `viewer` argument, so pages and API share one authorization path. The client quote form uses `POST /api/quotes`, as the brief requires.

## UI

Plain Tailwind and semantic HTML. Every input has a `<label>`. Errors are linked with `aria-describedby` and `aria-invalid`. There is a visible focus style. The results page uses a proper `<table>`. Layout is a single column that works on mobile. A top nav shows the user's name, My quotes, New quote, Admin (admins only) and Sign out. Client-side validation uses the same Zod schema as the server.

## Observability

- `pino` writes JSON to stdout. The level comes from `LOG_LEVEL`.
- `withLogging` wraps each route handler. It assigns a `requestId` (or uses `x-request-id`), logs `request.start` and `request.end` with method, path, status and duration, and logs `request.error` with the stack on an unhandled error, returning a 500 `{ error }`.
- Redaction: `password`, `passwordHash`, `authorization` and `cookie` are never logged.
- Domain events are logged as `quote.created` with the id, user id and band.

## Infra

- `docker-compose.yml` runs `db` (postgres:17, with a healthcheck) and `app` (built from the `Dockerfile`).
- The `Dockerfile` is a multi-stage pnpm build producing the standalone Next output. The app container entrypoint runs migrations (drizzle-orm's built-in `migrate()`, so `drizzle-kit` isn't needed at runtime) and the idempotent seed (a small script bundled into the runtime stage), then starts the server.
- **Local dev:** `docker compose up db`, then `pnpm db:migrate && pnpm db:seed && pnpm dev`.
- `.env.example` keys: `DATABASE_URL`, `TEST_DATABASE_URL`, `AUTH_SECRET`, `AUTH_TRUST_HOST=true` (needed behind Docker), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DEMO_PASSWORD`, `LOG_LEVEL`.

## Testing

- **Unit (Vitest):** pricing (bands, boundaries, amortization, rounding, down payment), validation schema (each rule plus the cross-field rule), quote mapper.
- **Integration (Vitest, real Postgres):** a separate `greenquote_test` database in the same compose Postgres. Migrations run in global setup and tables are truncated between tests. Route handlers are called directly with a `Request`, with `auth/session` mocked to act as a given user. Covers:
  - POST happy path and the 400 response
  - 401 when signed out
  - GET by id for the owner (200), another user (404) and an admin (200)
  - list scoping, and the admin `q` filter
  - 403 when a non-admin passes `scope=all`
  - register (201, duplicate 409, role not settable)
  - health
- **E2E (Playwright, bonus):** register or sign in → submit a quote → see the price, band and three offers. Runs against `pnpm build && pnpm start` with the dev database.
- **Scripts:** `pnpm test` (unit), `pnpm test:int`, `pnpm test:e2e`, `pnpm lint`, `pnpm format`, `pnpm typecheck`.

## Build order, commits and the 4-hour cut line

Each step ends in one or two commits with conventional messages (`feat:`, `test:`, `chore:`, `docs:`).

1. Scaffold Next, TypeScript, Tailwind, oxlint/oxfmt, Vitest, compose with Postgres, `.env.example`.
2. Pricing and validation, test-first.
3. DB schema, migration and seed.
4. Logger, HTTP helpers, health endpoint and its test.
5. Auth: config, register endpoint, login and register pages, session helpers, proxy.
6. Quote service and API routes, plus integration tests.
7. Pages: new quote form, results, my quotes, admin.
8. Dockerfile and the full compose app.
9. README (setup, run, test, decisions, trade-offs, what's next) and `docs/api.md`.
10. **Cut line.** Everything above is the core. Only if time remains: the Playwright E2E test.

## Calls made after the builder check

These were decided by Claude, not the user:
- `downPayment` is limited to 2 decimals.
- Migrations at runtime use drizzle-orm's built-in migrator.
- The demo user's password comes from an env var, and demo quotes are only seeded when that user has none.
- A non-admin opening `/admin/quotes` gets a 403 page via `forbidden()`.

## Left to the builder

- Exact Tailwind styling, component breakdown within pages, and copy text.
- Helper naming inside modules.
- Whether the admin page has a user dropdown in addition to the search box. The search box alone is enough.
