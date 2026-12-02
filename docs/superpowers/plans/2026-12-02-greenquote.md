# GreenQuote Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Next.js app where a signed-in user requests a solar financing pre-qualification quote (price, risk band, 5/10/15-year offers), lists their quotes, and an admin views and filters all quotes.

**Architecture:** Next.js 16 App Router. Route handlers stay thin: they parse input, call a service and map the result to HTTP. Domain logic lives in `src/lib`: pure pricing, Zod validation, and a quote service that is the only code that queries quotes and that enforces access through a `viewer` argument. Auth.js v5 Credentials provider with JWT sessions, wrapped by a single `session.ts` module. Postgres via Drizzle.

**Tech Stack:** Next.js 16, React 19, TypeScript (strict), Auth.js `next-auth@beta`, bcryptjs, Drizzle ORM + drizzle-kit, `pg`, Zod 4, pino, Tailwind 4, Vitest 4, Playwright, oxlint, oxfmt, esbuild (bundles the migrate and seed scripts), tsx, pnpm, Docker / Postgres 17.

**Spec:** `docs/superpowers/specs/2026-12-02-greenquote-design.md`

## Global Constraints

- Currency is **EUR**. API money values are numbers in euros rounded to cents, and every response carries `"currency": "EUR"`. The UI formats money with `Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" })`.
- APR is a decimal fraction in code and in the API (`0.069`). The UI shows it as `6.9%`.
- Pricing constants:
  - `systemPrice = systemSizeKw × 1200`
  - APR by band: A `0.069`, B `0.089`, C `0.119`
  - Terms: `[5, 10, 15]` years
  - Monthly payment: `M = P·r/(1−(1+r)^−n)`, with `r = apr/12` and `n = years×12`, rounded to cents once at the end
- Risk band:
  - `A` if consumption ≥ 400 and size ≤ 6
  - otherwise `B` if consumption ≥ 250
  - otherwise `C`
- Error body: `{ error: { code: string, message: string, fields?: Record<string, string[]> } }`
- Error codes: `validation_error` 400, `unauthorized` 401, `forbidden` 403, `not_found` 404, `conflict` 409, `internal_error` 500.
- A quote's `userId` always comes from the session, never from the request body. Role is never accepted from a client.
- When a quote belongs to someone else and the caller isn't an admin, return 404, not 403.
- The authorization boundary is `src/lib/auth/session.ts` together with the service `viewer` checks. `proxy.ts` is only a UX redirect.
- Never log `password`, `passwordHash`, `authorization` or `cookie`.
- Use the `@/*` import alias for `src/*`.
- Commits follow Conventional Commits and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Before each commit: `pnpm lint && pnpm typecheck` passes and the relevant tests pass.

## Review Focus

1. **Bad numbers in a JSON body.** Strings, `null`, negative values or an absent field for `systemSizeKw`, `monthlyConsumptionKwh` or `downPayment` → 400 with a per-field message, never 500 and never `NaN` stored. Tested in Task 3.
2. **Body that isn't JSON** (or empty) on `POST /api/quotes` and `POST /api/auth/register` → 400 `validation_error`, not 500. Tested in Tasks 6 and 7.
3. **Malformed quote id** (`/api/quotes/not-a-uuid`) → 404, not a Postgres "invalid uuid" 500. Tested in Task 7.
4. **Email case.** Registering `Ann@Example.com` then logging in with `ann@example.com` works. Registering `ANN@example.com` afterwards → 409. Tested in Task 6.
5. **Admin search text containing `%` or `_`, or empty.** Special characters match literally. An empty or whitespace `q` returns all quotes. Tested in Task 7.

---

## File structure

```
.env.example  docker-compose.yml  Dockerfile  docker-entrypoint.sh
drizzle.config.ts  next.config.ts  vitest.config.ts  playwright.config.ts
.oxlintrc.json  .oxfmtrc.json  README.md  docs/api.md
drizzle/                         generated SQL migrations (committed)
scripts/migrate.ts  scripts/seed.ts   CLI entrypoints (tsx locally, esbuild bundle in Docker)
src/
  proxy.ts
  types/next-auth.d.ts
  lib/
    pricing.ts                   pure pricing model
    validation.ts                quoteInputSchema, registerSchema
    errors.ts                    AppError + subclasses
    http.ts                      json(), parseJson(), withLogging()
    logger.ts                    pino instance
    format.ts                    formatEur(), formatApr(), formatDate()
    db/client.ts  db/schema.ts  db/migrate.ts  db/seed.ts
    auth/password.ts  auth/config.ts  auth/current-user.ts  auth/session.ts
    users/service.ts
    quotes/types.ts  quotes/mapper.ts  quotes/service.ts
  app/
    layout.tsx  page.tsx  globals.css  forbidden.tsx
    (auth)/login/page.tsx  (auth)/login/login-form.tsx
    (auth)/register/page.tsx  (auth)/register/register-form.tsx
    quotes/page.tsx  quotes/new/page.tsx  quotes/new/quote-form.tsx  quotes/[id]/page.tsx
    admin/quotes/page.tsx
    api/health/route.ts  api/auth/[...nextauth]/route.ts  api/auth/register/route.ts
    api/quotes/route.ts  api/quotes/[id]/route.ts
  components/
    nav.tsx  field.tsx  quotes-table.tsx  quote-result.tsx
tests/
  unit/pricing.test.ts  unit/validation.test.ts  unit/mapper.test.ts  unit/http.test.ts  unit/format.test.ts
  integration/setup/global-setup.ts  integration/setup/db.ts  integration/setup/session-mock.ts
  integration/seed.test.ts  integration/health.test.ts  integration/users.test.ts
  integration/register.test.ts  integration/quotes.test.ts
  e2e/quote-flow.spec.ts
```

---

### Task 1: Project scaffold and tooling

**Files:**
- Create: the Next app via `create-next-app`, `vitest.config.ts`, `.oxlintrc.json`, `.oxfmtrc.json`, `docker-compose.yml` (db service only for now), `.env.example`, `.gitignore` additions
- Modify: `package.json` scripts, `next.config.ts`, `tsconfig.json`
- Test: `tests/unit/smoke.test.ts` (deleted in Task 2)

**Interfaces:**
- Produces:
  - scripts `dev`, `build`, `start`, `lint`, `format`, `format:check`, `typecheck`, `test` (unit project), `test:int` (integration project), `test:e2e`, `db:generate`, `db:migrate`, `db:seed`, `build:scripts`, `check` (lint + format:check + typecheck + test)
  - Vitest projects `unit` and `integration`

- [ ] **Step 1: Scaffold.** Use `pnpm create next-app@latest . --ts --tailwind --app --src-dir --import-alias "@/*" --use-pnpm --no-eslint --turbopack`. Keep `task.md` and `docs/`. Remove the boilerplate content in `page.tsx` and the SVGs in `public/`.
- [ ] **Step 2: Install dependencies.**
  - Runtime: `next-auth@beta bcryptjs drizzle-orm pg zod pino`
  - Dev: `drizzle-kit @types/pg vitest vite-tsconfig-paths tsx esbuild oxlint oxfmt @playwright/test`
- [ ] **Step 3: Configure Next.** In `next.config.ts`:
  - `output: "standalone"`
  - `serverExternalPackages: ["pino"]`
  - `experimental: { authInterrupts: true }` (needed for `forbidden()`)
  - Add `"packageManager"` to `package.json` with the installed pnpm version.
- [ ] **Step 4: Configure `vitest.config.ts`.**
  - Load `.env` with `loadEnv("test", process.cwd(), "")` and use the `vite-tsconfig-paths` plugin.
  - Project `unit`: includes `tests/unit/**/*.test.ts`, environment `node`.
  - Project `integration`:
    - includes `tests/integration/**/*.test.ts`
    - `globalSetup: tests/integration/setup/global-setup.ts`
    - `setupFiles: tests/integration/setup/session-mock.ts`
    - `env: { DATABASE_URL: env.TEST_DATABASE_URL, LOG_LEVEL: "silent" }`
    - `fileParallelism: false`
  - The setup files are created in Task 4. Until then, the integration project matches no files.
- [ ] **Step 5: Lint, format and Compose config.**
  - `.oxlintrc.json`: plugins `typescript`, `react`, `nextjs`, `import`; category `correctness` set to error. `.oxfmtrc.json`: defaults. Run `pnpm format` once.
  - `docker-compose.yml` service `db`: `postgres:17-alpine`, user/password/db all `greenquote`, port `5432:5432`, named volume, healthcheck `pg_isready -U greenquote`.
  - `.env.example` keys and defaults:
    - `DATABASE_URL=postgres://greenquote:greenquote@localhost:5432/greenquote`
    - `TEST_DATABASE_URL=postgres://greenquote:greenquote@localhost:5432/greenquote_test`
    - `AUTH_SECRET=change-me-generate-with-openssl-rand-base64-32`
    - `AUTH_TRUST_HOST=true`
    - `ADMIN_EMAIL=admin@test.com`
    - `ADMIN_PASSWORD=admin12345`
    - `DEMO_PASSWORD=demo12345`
    - `LOG_LEVEL=info`
  - Copy `.env.example` to `.env` (ignored by git).
- [ ] **Step 6: Write the smoke test.** `tests/unit/smoke.test.ts`: `expect(1 + 1).toBe(2)`.
- [ ] **Step 7: Verify the toolchain.**
  - `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build` all exit 0.
  - `docker compose up -d db` reports healthy within 30s (`docker compose ps`).
- [ ] **Step 8: Commit.** `chore: scaffold Next.js app with tooling and Postgres compose`

---

### Task 2: Pricing model

**Files:**
- Create: `src/lib/pricing.ts`
- Test: `tests/unit/pricing.test.ts` (delete `tests/unit/smoke.test.ts`)

**Interfaces:**
- Produces:
  ```ts
  export type RiskBand = "A" | "B" | "C";
  export const PRICE_PER_KW = 1200;
  export const TERMS_YEARS = [5, 10, 15] as const;
  export const APR_BY_BAND: Record<RiskBand, number>; // { A: 0.069, B: 0.089, C: 0.119 }
  export interface Offer { termYears: number; apr: number; principalUsed: number; monthlyPayment: number }
  export interface PricingInput { monthlyConsumptionKwh: number; systemSizeKw: number; downPayment: number }
  export interface PricingResult { systemPrice: number; principal: number; riskBand: RiskBand; offers: Offer[] }
  export function roundToCents(value: number): number;
  export function calculateSystemPrice(systemSizeKw: number): number;      // rounded to cents
  export function determineRiskBand(monthlyConsumptionKwh: number, systemSizeKw: number): RiskBand;
  export function calculateMonthlyPayment(principal: number, apr: number, termYears: number): number; // rounded to cents
  export function priceQuote(input: PricingInput): PricingResult;
  ```

- [ ] **Step 1: Write failing tests.**
  ```ts
  describe("calculateSystemPrice", () => {
    it("multiplies kW by 1200", () => expect(calculateSystemPrice(6)).toBe(7200));
    it("removes float noise", () => expect(calculateSystemPrice(0.07)).toBe(84)); // raw 84.00000000000001
  });
  describe("determineRiskBand", () => {
    it.each([
      [400, 6, "A"], [1000, 3, "A"],
      [400, 6.01, "B"], [399, 6, "B"], [500, 7, "B"], [250, 10, "B"],
      [249, 6, "C"], [0, 1, "C"],
    ])("consumption %d kWh, size %d kW → %s", (c, s, band) =>
      expect(determineRiskBand(c, s)).toBe(band));
  });
  describe("calculateMonthlyPayment", () => {
    it.each([
      [7200, 0.069, 5, 142.23], [7200, 0.069, 10, 83.23], [7200, 0.069, 15, 64.31],
      [8400, 0.089, 5, 173.96], [3600, 0.119, 15, 42.97],
    ])("P=%d apr=%d %dy → %d", (p, apr, y, m) =>
      expect(calculateMonthlyPayment(p, apr, y)).toBe(m));
  });
  describe("priceQuote", () => {
    it("builds three offers at the band APR", () => {
      const r = priceQuote({ monthlyConsumptionKwh: 450, systemSizeKw: 6, downPayment: 0 });
      expect(r).toEqual({ systemPrice: 7200, principal: 7200, riskBand: "A", offers: [
        { termYears: 5, apr: 0.069, principalUsed: 7200, monthlyPayment: 142.23 },
        { termYears: 10, apr: 0.069, principalUsed: 7200, monthlyPayment: 83.23 },
        { termYears: 15, apr: 0.069, principalUsed: 7200, monthlyPayment: 64.31 }]});
    });
    it("subtracts the down payment from the principal", () => {
      const r = priceQuote({ monthlyConsumptionKwh: 450, systemSizeKw: 6, downPayment: 1200 });
      expect(r.principal).toBe(6000);
      expect(r.offers.map(o => o.monthlyPayment)).toEqual([118.52, 69.36, 53.59]);
    });
  });
  ```
- [ ] **Step 2: Run the tests and confirm they fail.** `pnpm test tests/unit/pricing.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement `src/lib/pricing.ts`.**
  - `roundToCents(x) = Math.round(x * 100) / 100`.
  - `principal = roundToCents(systemPrice − downPayment)`.
  - Throw `RangeError` if `principal <= 0`. Validation already prevents this; the throw guards against misuse.
- [ ] **Step 4: Run the tests and confirm they pass.** `pnpm test`. Expected: all PASS.
- [ ] **Step 5: Commit.** `feat: add pricing model with risk bands and amortized offers`

---

### Task 3: Input validation

**Files:**
- Create: `src/lib/validation.ts`
- Test: `tests/unit/validation.test.ts`

**Interfaces:**
- Consumes: `calculateSystemPrice` from Task 2.
- Produces:
  ```ts
  export const quoteInputSchema: z.ZodType<QuoteInput, QuoteFormValues>;
  export type QuoteFormValues = z.input<typeof quoteInputSchema>; // downPayment optional
  export type QuoteInput = z.output<typeof quoteInputSchema>;     // downPayment: number (default 0)
  export const registerSchema; export type RegisterInput = z.output<typeof registerSchema>;
  export const loginSchema;    // { email, password: min 1 }
  export function fieldErrors(error: z.ZodError): Record<string, string[]>; // z.flattenError(error).fieldErrors
  ```
- Rules (from the spec):
  - `fullName`: trim, 1–120 characters.
  - `email`: `z.email()`, trimmed and lowercased.
  - `address`: trim, 5–300 characters.
  - `monthlyConsumptionKwh`: finite number, 0–100000.
  - `systemSizeKw`: finite number, > 0 and ≤ 100, at most 2 decimals.
  - `downPayment`: optional finite number, ≥ 0, at most 2 decimals, default 0.
  - Cross-field rule (in a `superRefine` on `downPayment`): `downPayment < calculateSystemPrice(systemSizeKw)`. Message: `"Down payment must be less than the system price"`. Run it only when `systemSizeKw` is valid.
  - `registerSchema`: `fullName` and `email` as above, `password` 8–72 characters (72 is bcrypt's limit).
  - "At most 2 decimals" means `Math.abs(x * 100 - Math.round(x * 100)) < 1e-9`.
  - No coercion: strings are rejected. The client form converts its inputs to numbers.

- [ ] **Step 1: Write failing tests.** Use `const valid = { fullName: "Ann Lee", email: "Ann@Example.com", address: "1 Solar Street, Dublin", monthlyConsumptionKwh: 450, systemSizeKw: 6 }`.
  - `"accepts a valid input, lowercases email, defaults downPayment to 0"`: `parse(valid)` gives `email: "ann@example.com"` and `downPayment: 0`.
  - `it.each` over invalid inputs, each asserting `success === false` and that `fieldErrors(error)` has the named key:
    - `{ systemSizeKw: "6" }` → `systemSizeKw`
    - `{ systemSizeKw: null }` → `systemSizeKw`
    - `{ systemSizeKw: 0 }` → `systemSizeKw`
    - `{ systemSizeKw: 100.01 }` → `systemSizeKw`
    - `{ systemSizeKw: 6.123 }` → `systemSizeKw`
    - `{ monthlyConsumptionKwh: -1 }` → `monthlyConsumptionKwh`
    - `{ monthlyConsumptionKwh: undefined }` → `monthlyConsumptionKwh`
    - `{ downPayment: -5 }` → `downPayment`
    - `{ downPayment: 10.555 }` → `downPayment`
    - `{ email: "nope" }` → `email`
    - `{ address: "x" }` → `address`
    - `{ fullName: "  " }` → `fullName`
  - `"rejects downPayment equal to system price"`: `{ ...valid, downPayment: 7200 }` gives a `downPayment` error with the exact message above.
  - `"accepts downPayment just below system price"`: `downPayment: 7199.99` succeeds.
  - `registerSchema`: rejects a 7-character password and accepts 8 characters.
- [ ] **Step 2: Run the tests and confirm they fail.** `pnpm test tests/unit/validation.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `src/lib/validation.ts`** per the Interfaces and rules above.
- [ ] **Step 4: Run the tests and confirm they pass.** `pnpm test`. Expected: PASS.
- [ ] **Step 5: Commit.** `feat: add shared zod schemas for quote and registration input`

---

### Task 4: Database schema, migrations, seed and integration test harness

**Files:**
- Create: `drizzle.config.ts`, `src/lib/db/client.ts`, `src/lib/db/schema.ts`, `src/lib/db/migrate.ts`, `src/lib/db/seed.ts`, `src/lib/auth/password.ts`, `scripts/migrate.ts`, `scripts/seed.ts`, `drizzle/*` (generated)
- Create: `tests/integration/setup/global-setup.ts`, `tests/integration/setup/db.ts`, `tests/integration/setup/session-mock.ts` (placeholder until Task 6)
- Test: `tests/integration/seed.test.ts`

**Interfaces:**
- Consumes: `Offer` and `RiskBand` from Task 2.
- Produces:
  ```ts
  // client.ts — pg Pool from process.env.DATABASE_URL (pool creation must not connect, so `next build` works without a DB)
  export const pool: Pool; export const db: NodePgDatabase<typeof schema>;
  // schema.ts
  export const roleEnum = pgEnum("role", ["user", "admin"]);
  export const users;  // id uuid pk defaultRandom, email text unique notNull, fullName, passwordHash, role default "user", createdAt timestamptz defaultNow
  export const quotes; // id uuid pk defaultRandom, userId uuid fk→users.id (cascade) indexed, fullName, email, address,
                       // monthlyConsumptionKwh numeric(10,2) mode number, systemSizeKw numeric(6,2) mode number,
                       // downPayment/systemPrice/principal numeric(12,2) mode number, riskBand text $type<RiskBand>,
                       // offers jsonb $type<Offer[]>, createdAt timestamptz defaultNow indexed
  export type UserRow = typeof users.$inferSelect; export type QuoteRow = typeof quotes.$inferSelect;
  // migrate.ts
  export async function runMigrations(database?: typeof db): Promise<void>; // migrationsFolder: "drizzle"
  // seed.ts
  export async function seed(database: typeof db, opts: { adminEmail: string; adminPassword: string; demoPassword: string }): Promise<void>;
  // password.ts
  export function hashPassword(plain: string): Promise<string>;                 // bcryptjs, cost 10
  export function verifyPassword(plain: string, hash: string): Promise<boolean>;
  // tests/integration/setup/db.ts
  export async function resetDb(): Promise<void>; // TRUNCATE quotes, users RESTART IDENTITY CASCADE
  ```
- Seed behavior:
  - Upsert the admin (`role: "admin"`, name `"Admin"`) on email conflict, updating role and password hash.
  - Upsert the demo user `demo@test.com` / `"Demo User"`.
  - Insert 2 demo quotes only if the demo user has none. Price them with `priceQuote`:
    - `{450 kWh, 5 kW, 0}`, band A
    - `{300 kWh, 8 kW, 2000}`, band B
  - Address `"1 Demo Street, Dublin"`.
- `scripts/migrate.ts` and `scripts/seed.ts` call these functions, read their values from `process.env`, `await pool.end()` at the end, and exit non-zero on error.
- Locally they run with `tsx --env-file=.env`.
- `build:scripts` bundles them for Docker: `esbuild scripts/migrate.ts scripts/seed.ts --bundle --platform=node --format=esm --outdir=dist/scripts --out-extension:.js=.mjs --external:pg-native --banner:js="import{createRequire}from'module';const require=createRequire(import.meta.url);"`
- `global-setup.ts`:
  - Connect to the `postgres` maintenance DB taken from `TEST_DATABASE_URL`.
  - `CREATE DATABASE greenquote_test` if it doesn't exist.
  - Run `runMigrations` against the test URL.

- [ ] **Step 1: Write `schema.ts`, `client.ts` and `drizzle.config.ts`,** then generate the migration. `pnpm db:generate` creates `drizzle/0000_*.sql`.
- [ ] **Step 2: Write the failing test** `tests/integration/seed.test.ts`. In `beforeEach`, call `resetDb()`.
  - `"seeds one admin and a demo user with two quotes"`:
    - Users are `admin@test.com` (role `admin`) and `demo@test.com` (role `user`).
    - There are 2 quotes, with bands `["A", "B"]`.
  - `"is idempotent"`: calling `seed` twice still gives 2 users and 2 quotes.
  - `"stores a verifiable password hash"`: `verifyPassword("admin12345", admin.passwordHash)` is `true`.
- [ ] **Step 3: Run the test and confirm it fails.** `pnpm test:int`. Expected: FAIL (`seed` not implemented).
- [ ] **Step 4: Implement** `password.ts`, `migrate.ts`, `seed.ts`, the scripts and the test setup files.
- [ ] **Step 5: Run the tests and confirm they pass.**
  - `pnpm test:int` passes.
  - `pnpm db:migrate && pnpm db:seed` against the dev DB exits 0.
  - Running `pnpm db:seed` again exits 0.
- [ ] **Step 6: Commit.** `feat: add users/quotes schema, migrations and idempotent seed`

---

### Task 5: Logging, HTTP helpers and health endpoint

**Files:**
- Create: `src/lib/logger.ts`, `src/lib/errors.ts`, `src/lib/http.ts`, `src/app/api/health/route.ts`
- Test: `tests/unit/http.test.ts`, `tests/integration/health.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // logger.ts
  export const logger: pino.Logger; // level from LOG_LEVEL (default "info"); redact paths: password, passwordHash, *.password, *.passwordHash, req.headers.authorization, req.headers.cookie
  // errors.ts
  export class AppError extends Error { constructor(readonly status: number, readonly code: string, message: string, readonly fields?: Record<string, string[]>) }
  export class ValidationError extends AppError {}   // (fields, message = "Invalid input") → 400 "validation_error"
  export class UnauthorizedError extends AppError {} // 401 "unauthorized", "Authentication required"
  export class ForbiddenError extends AppError {}    // 403 "forbidden", "Not allowed"
  export class NotFoundError extends AppError {}     // 404 "not_found", "Not found"
  export class ConflictError extends AppError {}     // (message) → 409 "conflict"
  // http.ts
  export function json(data: unknown, status?: number): Response;
  export function errorResponse(error: AppError): Response; // { error: { code, message, fields? } }
  export async function parseJson<S extends z.ZodType>(req: Request, schema: S): Promise<z.output<S>>; // bad JSON → ValidationError({}, "Request body must be valid JSON"); schema failure → ValidationError(fieldErrors(err))
  export function withLogging<C>(handler: (req: Request, ctx: C) => Promise<Response>): (req: Request, ctx: C) => Promise<Response>;
  ```
- `withLogging` behavior:
  - `requestId` is the `x-request-id` header or `crypto.randomUUID()`.
  - Use a child logger with `{ requestId, method, path }`.
  - Log `request.start` at debug and `request.end` at info with `{ status, durationMs }`.
  - An `AppError` maps to `errorResponse` (logged at info for 4xx).
  - Any other error logs `request.error` with `err` at error level and returns 500 `internal_error` with message `"Something went wrong"`.
  - Set the `x-request-id` header on every response.
- Health (`GET`, wrapped in `withLogging`):
  - Runs `db.execute(sql\`select 1\`)`.
  - Success: 200 `{ status: "ok", db: "ok" }`.
  - Error: 503 `{ status: "degraded", db: "down" }`.

- [ ] **Step 1: Write failing tests.**
  - `tests/unit/http.test.ts`:
    - `"maps AppError to its status and error body"`: a handler throws `new NotFoundError()` → status 404, body `{ error: { code: "not_found", message: "Not found" } }`.
    - `"maps unknown errors to 500 without leaking the message"`: a handler throws `new Error("secret")` → 500, the body doesn't contain `"secret"`.
    - `"echoes x-request-id"`.
    - `"parseJson rejects invalid JSON with validation_error"`: `new Request(url, { method: "POST", body: "{oops" })` → `ValidationError`.
  - `tests/integration/health.test.ts`:
    - `"returns ok when db is reachable"`: 200 and `db: "ok"`.
    - `"returns 503 when db query fails"`: `vi.spyOn(db, "execute").mockRejectedValueOnce(new Error("down"))` → 503 and `db: "down"`.
- [ ] **Step 2: Run the tests and confirm they fail.** `pnpm test && pnpm test:int`. Expected: FAIL.
- [ ] **Step 3: Implement** `logger.ts`, `errors.ts`, `http.ts` and the health route.
- [ ] **Step 4: Run the tests and confirm they pass.** Both commands PASS. With `pnpm dev`, `curl -i localhost:3000/api/health` returns 200 and a JSON log line appears.
- [ ] **Step 5: Commit.** `feat: add structured logging, error mapping and health endpoint`

---

### Task 6: Auth (users service, Auth.js, register endpoint, session helpers, proxy)

**Files:**
- Create: `src/lib/users/service.ts`, `src/lib/auth/config.ts`, `src/lib/auth/current-user.ts`, `src/lib/auth/session.ts`, `src/types/next-auth.d.ts`, `src/app/api/auth/[...nextauth]/route.ts`, `src/app/api/auth/register/route.ts`, `src/proxy.ts`
- Modify: `tests/integration/setup/session-mock.ts`, `tests/integration/setup/db.ts`
- Test: `tests/integration/users.test.ts`, `tests/integration/register.test.ts`

**Interfaces:**
- Consumes: `registerSchema` and `loginSchema` (Task 3), `db`, `users` and `hashPassword`/`verifyPassword` (Task 4), errors and `parseJson`/`withLogging` (Task 5).
- Produces:
  ```ts
  // users/service.ts
  export interface PublicUser { id: string; email: string; fullName: string; role: "user" | "admin" }
  export async function createUser(input: RegisterInput): Promise<PublicUser>; // role always "user"; unique violation (pg code 23505) → ConflictError("An account with this email already exists")
  export async function verifyCredentials(email: string, password: string): Promise<PublicUser | null>; // email lowercased+trimmed before lookup
  // auth/config.ts
  export const { handlers, auth, signIn, signOut } = NextAuth({ session: { strategy: "jwt" }, pages: { signIn: "/login" }, providers: [Credentials(...)], callbacks: { jwt, session } });
  // auth/current-user.ts — the only module that calls Auth.js `auth()`; tests mock this one
  export interface SessionUser { id: string; email: string; name: string; role: "user" | "admin" }
  export async function getCurrentUser(): Promise<SessionUser | null>;
  // auth/session.ts — re-exports SessionUser and getCurrentUser; guards built on getCurrentUser
  export async function requireUser(): Promise<SessionUser>;      // throws UnauthorizedError (API)
  export async function requireAdmin(): Promise<SessionUser>;     // UnauthorizedError | ForbiddenError (API)
  export async function requirePageUser(): Promise<SessionUser>;  // redirect("/login") (pages)
  export async function requirePageAdmin(): Promise<SessionUser>; // redirect("/login") | forbidden() (pages)
  // tests/integration/setup/session-mock.ts
  export function signInAs(user: SessionUser | null): void; // vi.mock("@/lib/auth/current-user") so getCurrentUser returns that user; the real session.ts guards run on top of it. Reset to null in beforeEach.
  // tests/integration/setup/db.ts (added here)
  export async function createTestUser(overrides?: Partial<{ email: string; fullName: string; role: "user" | "admin" }>): Promise<SessionUser>;
  ```
- Register route: `POST`, `withLogging`, `parseJson(registerSchema)`, `createUser`. Returns 201 `{ user: PublicUser }`.
- `next-auth.d.ts` adds `id` and `role` to `Session["user"]` and to `JWT`.
- `proxy.ts`:
  - `export default auth((req) => …)`
  - Redirects to `/login?callbackUrl=<path>` when `!req.auth`.
  - `matcher: ["/quotes/:path*", "/admin/:path*"]`.

- [ ] **Step 1: Write failing tests.**
  - `users.test.ts`:
    - `"createUser stores a hashed password and role user"`: the row's `passwordHash` is not equal to the password, and `role` is `"user"`.
    - `"verifyCredentials accepts the right password regardless of email case"`: create with `Ann@Example.com`; `verifyCredentials("ann@example.com", pw)` returns `id` equal to the created id.
    - `"verifyCredentials returns null for wrong password and unknown email"`.
    - `"createUser rejects duplicate email ignoring case"`: a second create with `ANN@example.com` rejects with `ConflictError`.
  - `register.test.ts` (calls the route `POST` directly):
    - Valid body → 201; `user.role` is `"user"`; the body has no `passwordHash`.
    - Body containing `role: "admin"` → 201 with `role: "user"`.
    - Duplicate email → 409 `conflict`.
    - Password `"short"` → 400 with `fields.password`.
    - Body `"{oops"` → 400 `validation_error`.
- [ ] **Step 2: Run the tests and confirm they fail.** `pnpm test:int`. Expected: FAIL.
- [ ] **Step 3: Implement** the files listed above. In `authorize`, use `loginSchema.safeParse` and then `verifyCredentials`. On failure return `null`, so unknown email and wrong password give the same generic error.
- [ ] **Step 4: Run the tests and confirm they pass.** `pnpm test:int` passes. Then check by hand with `pnpm dev`:
  - `/quotes` redirects to `/login?callbackUrl=%2Fquotes` (the page itself is a 404 until Task 9, after the redirect).
- [ ] **Step 5: Commit.** `feat: add email/password auth with Auth.js, registration and session guards`

---

### Task 7: Quote service and quote API

**Files:**
- Create: `src/lib/quotes/types.ts`, `src/lib/quotes/mapper.ts`, `src/lib/quotes/service.ts`, `src/app/api/quotes/route.ts`, `src/app/api/quotes/[id]/route.ts`
- Test: `tests/unit/mapper.test.ts`, `tests/integration/quotes.test.ts`

**Interfaces:**
- Consumes: `priceQuote` (Task 2), `quoteInputSchema`/`QuoteInput` (Task 3), `db`/`quotes`/`users`/`QuoteRow` (Task 4), errors/`json`/`parseJson`/`withLogging` (Task 5), `SessionUser`/`requireUser` (Task 6).
- Produces:
  ```ts
  // types.ts
  export interface Quote { id: string; createdAt: string; currency: "EUR";
    input: { fullName: string; email: string; address: string; monthlyConsumptionKwh: number; systemSizeKw: number; downPayment: number };
    result: { systemPrice: number; principal: number; riskBand: RiskBand; offers: Offer[] } }
  export interface QuoteSummary { id: string; createdAt: string; systemSizeKw: number; systemPrice: number; riskBand: RiskBand; owner: { name: string; email: string } }
  export interface ListQuotesOptions { scope?: "mine" | "all"; q?: string }
  // mapper.ts
  export function toQuote(row: QuoteRow): Quote;
  // service.ts
  export async function createQuote(viewer: SessionUser, input: QuoteInput): Promise<Quote>; // logs quote.created {quoteId, userId, riskBand}
  export async function getQuote(viewer: SessionUser, id: string): Promise<Quote>;          // non-uuid id, missing, or not owner & not admin → NotFoundError
  export async function listQuotes(viewer: SessionUser, options?: ListQuotesOptions): Promise<QuoteSummary[]>;
  ```
- `listQuotes` behavior:
  - Joins `users` to get the owner's name and email. Results are ordered by `createdAt desc`.
  - `scope: "all"` for a non-admin throws `ForbiddenError`.
  - `q` is trimmed; an empty `q` is ignored.
  - Otherwise `q` is matched with `ILIKE` against the owner's `users.full_name` or `users.email`.
  - Escape `\`, `%` and `_` in `q`, and wrap the pattern in `%…%`.
  - `q` is ignored unless `scope` is `"all"`.
- Routes, all wrapped in `withLogging`, each starting with `requireUser()`:
  - `POST /api/quotes`: `parseJson(quoteInputSchema)` → 201 `Quote`.
  - `GET /api/quotes`: reads `scope` and `q` from the URL search params → 200 `{ quotes: QuoteSummary[] }`.
  - `GET /api/quotes/[id]`: `params` is a `Promise<{ id: string }>` (Next 16) → 200 `Quote`.

- [ ] **Step 1: Write failing tests.**
  - `mapper.test.ts`: `"maps a row to the normalized Quote shape"`. A fixture row with `createdAt: new Date("2026-12-02T10:00:00Z")` → `createdAt: "2026-12-02T10:00:00.000Z"`, `currency: "EUR"`, and the input and result nested correctly.
  - `quotes.test.ts`. In `beforeEach`, `resetDb()` and create `alice`, `bob` and `admin` with `createTestUser`. Use the body `valid` from Task 3.
    - `"POST creates a quote for the session user"`: `signInAs(alice)` → 201, `result.systemPrice` 7200, `riskBand` "A", 3 offers with `monthlyPayment`s `[142.23, 83.23, 64.31]`, and the DB row's `userId` is `alice.id`.
    - `"POST ignores a userId in the body"`: the body has `userId: bob.id` → the row's `userId` is `alice.id`.
    - `"POST returns 401 when signed out"`: `signInAs(null)` → 401 `unauthorized`.
    - `"POST returns 400 with field errors"`: `systemSizeKw: "abc"` → 400 with `fields.systemSizeKw`.
    - `"POST returns 400 for non-JSON body"`.
    - `"POST returns 400 when downPayment ≥ systemPrice"` → `fields.downPayment`.
    - `"GET by id: owner 200, other user 404, admin 200"`.
    - `"GET by id: malformed id is 404"`: `"not-a-uuid"` → 404.
    - `"GET list returns only the caller's quotes, newest first"`.
    - `"GET list scope=all is 403 for non-admin"`.
    - `"GET list scope=all for admin returns everyone, filtered by q on owner name/email"`: `q=ALICE` → only alice's quotes; `q=%` → `[]` (no names contain `%`); `q=" "` → all quotes.
- [ ] **Step 2: Run the tests and confirm they fail.** `pnpm test && pnpm test:int`. Expected: FAIL.
- [ ] **Step 3: Implement** types, mapper, service and routes. Check the uuid shape with `z.uuid().safeParse(id)` before querying.
- [ ] **Step 4: Run the tests and confirm they pass.** Both commands PASS.
- [ ] **Step 5: Commit.** `feat: add quote service and /api/quotes endpoints with ownership checks`

---

### Task 8: App shell and auth pages

**Files:**
- Create: `src/lib/format.ts`, `src/components/nav.tsx`, `src/components/field.tsx`, `src/app/(auth)/login/page.tsx`, `src/app/(auth)/login/login-form.tsx`, `src/app/(auth)/register/page.tsx`, `src/app/(auth)/register/register-form.tsx`, `src/app/forbidden.tsx`
- Modify: `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`
- Test: `tests/unit/format.test.ts`

**Interfaces:**
- Consumes: `getCurrentUser` and `signOut` (Task 6), `registerSchema` and `loginSchema` (Task 3).
- Produces:
  ```ts
  export function formatEur(amount: number): string;   // en-IE EUR, e.g. "€7,200.00"
  export function formatApr(apr: number): string;      // 0.069 → "6.9%"
  export function formatDate(iso: string): string;     // en-IE date, e.g. "2 Dec 2026"
  // field.tsx — <Field label name type? defaultValue? error? hint? inputMode? step? required?> renders <label htmlFor>, <input id aria-invalid aria-describedby>, and <p id="{name}-error" role="alert"> when error
  ```
- `layout.tsx`:
  - `<html lang="en">`, a skip link, `<Nav />`, and `<main id="main" class="mx-auto max-w-3xl p-4">`.
- `Nav` (server component):
  - Signed in: shows the user's name, links "New quote" (`/quotes/new`) and "My quotes" (`/quotes`), plus "Admin" (`/admin/quotes`) for admins only, and a "Sign out" button that posts a server action calling `signOut({ redirectTo: "/login" })`.
  - Signed out: shows "Sign in" and "Register".
- `/` redirects to `/quotes/new` when signed in, otherwise to `/login`.
- `LoginForm`:
  - On submit, calls `signIn("credentials", { email, password, redirect: false })` from `next-auth/react`.
  - On error, shows `"Invalid email or password"` in a `role="alert"` region.
  - On success, `router.push(callbackUrl ?? "/quotes/new")` and `router.refresh()`.
- `RegisterForm`:
  - Validates with `registerSchema` on the client.
  - POSTs to `/api/auth/register` and shows server `fields` errors on the matching inputs.
  - On 201, signs in the same way as `LoginForm`.
- `forbidden.tsx`: "You don't have access to this page." with a link to `/quotes`.

- [ ] **Step 1: Write failing tests** in `format.test.ts`:
  - `formatEur(7200)` → `"€7,200.00"`
  - `formatEur(64.3)` → `"€64.30"`
  - `formatApr(0.069)` → `"6.9%"`
  - `formatApr(0.119)` → `"11.9%"`
- [ ] **Step 2: Run the tests and confirm they fail.** `pnpm test tests/unit/format.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `format.ts`, the components and the pages.
- [ ] **Step 4: Verify.**
  - `pnpm test` passes. `pnpm lint && pnpm typecheck` exits 0.
  - Manually in `pnpm dev`:
    - Register a new user, which lands on `/quotes/new` (404 until Task 9).
    - Sign out, then sign in as `admin@test.com`; the nav shows "Admin".
    - A wrong password shows the alert.
- [ ] **Step 5: Commit.** `feat: add app shell, login and registration pages`

---

### Task 9: Quote pages (new, results, my quotes, admin)

**Files:**
- Create: `src/app/quotes/new/page.tsx`, `src/app/quotes/new/quote-form.tsx`, `src/app/quotes/[id]/page.tsx`, `src/app/quotes/page.tsx`, `src/app/admin/quotes/page.tsx`, `src/components/quote-result.tsx`, `src/components/quotes-table.tsx`

**Interfaces:**
- Consumes: `requirePageUser`/`requirePageAdmin` (Task 6), `getQuote`/`listQuotes`/`Quote`/`QuoteSummary` and `NotFoundError` (Tasks 5 and 7), `quoteInputSchema`/`fieldErrors` (Task 3), `Field` and the formatters (Task 8).
- Produces:
  - `<QuoteResult quote: Quote />`:
    - A summary list: system price, down payment, principal, and the risk band with its APR.
    - An offers `<table>` with a `<caption>` and the columns Term, APR and Monthly payment, one row per offer.
  - `<QuotesTable quotes: QuoteSummary[]; showOwner: boolean />`:
    - Columns: Date, (Owner name and email when `showOwner`), System size (kW), Price, Band, and a "View" link to `/quotes/{id}` with an accessible label such as `"View quote from 2 Dec 2026"`.
    - With no quotes, shows "No quotes yet." and, on the user's own list only, a link to `/quotes/new`.
- `/quotes/new`:
  - `requirePageUser()`, then renders `<QuoteForm defaultFullName={user.name} defaultEmail={user.email} />`.
  - The form uses inputs with `type="number"`, `inputMode="decimal"` and `step="0.01"`.
  - On submit it builds the payload with `Number(...)`; an empty down payment is omitted.
  - It validates with `quoteInputSchema.safeParse` and shows errors per field.
  - It POSTs to `/api/quotes`. A 400 response's `fields` map onto the inputs.
  - On 201 it calls `router.push(\`/quotes/${quote.id}\`)`.
  - The submit button reads "Get pre-qualification" and is disabled while submitting.
- `/quotes/[id]`: `requirePageUser()`, then `getQuote`. Catch `NotFoundError` and call `notFound()`. Render a heading and `<QuoteResult>`.
- `/quotes`: `requirePageUser()`, then `listQuotes(user)`, rendered as `<QuotesTable showOwner={false} />`.
- `/admin/quotes`:
  - `requirePageAdmin()`.
  - `searchParams` is a `Promise` in Next 16; read `q` from it.
  - A GET `<form>` with a labeled search input "Filter by user name or email" and a submit button.
  - `listQuotes(user, { scope: "all", q })`, rendered as `<QuotesTable showOwner />`.

- [ ] **Step 1: Implement the components and pages.**
- [ ] **Step 2: Verify.**
  - `pnpm lint && pnpm typecheck && pnpm build` exits 0.
  - Manually in `pnpm dev`, as `demo@test.com`:
    - Submit 450 kWh / 6 kW. The results page shows €7,200.00, band A, and €142.23 / €83.23 / €64.31.
    - Submitting with a down payment of 7200 shows the inline error.
    - `/quotes` lists 3 quotes.
    - `/admin/quotes` shows the 403 page.
  - As admin: `/admin/quotes?q=demo` lists the demo user's quotes, and a demo quote opens.
  - Keyboard only: the form can be completed, and errors are announced.
- [ ] **Step 3: Commit.** `feat: add quote form, results, my quotes and admin pages`

---

### Task 10: Docker image and full compose

**Files:**
- Create: `Dockerfile`, `docker-entrypoint.sh`, `.dockerignore`
- Modify: `docker-compose.yml` (add the `app` service)

**Interfaces:**
- Consumes: the `build`, `build:scripts` and standalone output (Task 1), `drizzle/` and `scripts/` (Task 4).
- Dockerfile:
  - Stages on `node:24-alpine`: `deps` (`corepack enable && pnpm install --frozen-lockfile`) → `build` (`pnpm build && pnpm build:scripts`) → `runner`.
  - `runner`:
    - Non-root `node` user and `NODE_ENV=production`.
    - Copies `.next/standalone`, `.next/static` → `.next/static`, `public`, `drizzle`, `dist/scripts` and the entrypoint.
    - `EXPOSE 3000`.
    - `HEALTHCHECK` via `wget -qO- localhost:3000/api/health`.
- Entrypoint: `set -e; node dist/scripts/migrate.mjs; node dist/scripts/seed.mjs; exec node server.js`.
- Compose `app` service:
  - `build: .`, `ports: ["3000:3000"]`, `depends_on: db: condition: service_healthy`.
  - `environment`:
    - `DATABASE_URL=postgres://greenquote:greenquote@db:5432/greenquote`
    - `AUTH_SECRET: ${AUTH_SECRET}`, `AUTH_TRUST_HOST: "true"`
    - `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DEMO_PASSWORD` with `${VAR:-default}` fallbacks
    - `LOG_LEVEL: info`
    - `HOSTNAME: 0.0.0.0`

- [ ] **Step 1: Write** the Dockerfile, entrypoint, `.dockerignore` (`node_modules`, `.next`, `.env`, `dist`, `test-results`, `playwright-report`) and the compose app service.
- [ ] **Step 2: Verify.**
  - `docker compose up --build -d` succeeds.
  - `curl -s localhost:3000/api/health` → `{"status":"ok","db":"ok"}`.
  - `docker compose logs app` shows the migrate/seed output and JSON request logs.
  - Signing in as admin at `localhost:3000` works.
  - `docker compose restart app` succeeds, which shows the seed is idempotent.
- [ ] **Step 3: Commit.** `chore: add production Dockerfile and full docker-compose stack`

---

### Task 11: README and API reference

**Files:**
- Create: `README.md` (replacing the create-next-app one), `docs/api.md`

- README sections:
  1. What it is (two lines)
  2. Prerequisites: Node 24, pnpm, Docker
  3. Quick start with Docker (`cp .env.example .env`, set `AUTH_SECRET`, `docker compose up --build`, seeded logins)
  4. Local development (`docker compose up -d db`, `pnpm install`, `pnpm db:migrate`, `pnpm db:seed`, `pnpm dev`)
  5. Tests (`pnpm test`, `pnpm test:int` with the db running, `pnpm test:e2e`, `pnpm check`)
  6. Project structure (short tree plus one line per layer)
  7. Design decisions and trade-offs:
     - Auth.js beta with a JWT session: a role change applies on the next sign-in.
     - Offers stored as a jsonb snapshot.
     - 404 for quotes the caller doesn't own.
     - Server components call the service directly.
     - `proxy.ts` is UX only.
     - Down-payment rule.
     - EUR and rounding.
     - Health check touches the DB.
  8. What I'd do next: Keycloak/OIDC, rate limiting on auth, pagination, amortization schedule and PDF export, OpenAPI docs page, CI pipeline, refreshing the role from the DB in the session.
- `docs/api.md`:
  - Every endpoint from the spec's API table, each with method/path, auth, request body, a response example using the real values from Task 7 (7200 / A / 142.23…), and status codes.
  - The shared error shape and codes.

- [ ] **Step 1: Write both documents.**
- [ ] **Step 2: Verify.** Follow the README "Local development" and "Tests" steps from a clean `docker compose down -v`; every command succeeds as written.
- [ ] **Step 3: Commit.** `docs: add README and API reference`

---

### Task 12 (bonus, only if time remains): Playwright E2E

**Files:**
- Create: `playwright.config.ts`, `tests/e2e/quote-flow.spec.ts`

- Config:
  - `testDir: tests/e2e`.
  - `webServer: { command: "pnpm build && pnpm start", url: "http://localhost:3000/api/health", reuseExistingServer: !process.env.CI, timeout: 180_000 }`.
  - Chromium only.
  - Requires the dev DB migrated and seeded (documented in the README).
- Test `"user signs in, requests a quote and sees offers"`:
  1. Go to `/login` and fill `demo@test.com` / `demo12345`.
  2. Expect the URL `/quotes/new`, with the full name field pre-filled with `"Demo User"`.
  3. Fill the address, 450 and 6, then click "Get pre-qualification".
  4. Expect the URL `/quotes/<uuid>` and the text `€7,200.00`, `A` and `€142.23`.
  5. The offers table has 3 body rows.
  6. Go to `/quotes`; the table contains a row with `€7,200.00`.

- [ ] **Step 1: Write the config and test;** run `pnpm exec playwright install chromium`.
- [ ] **Step 2: Verify.** `pnpm test:e2e`. Expected: 1 passed.
- [ ] **Step 3: Commit.** `test: add Playwright e2e for sign-in → quote → results`
