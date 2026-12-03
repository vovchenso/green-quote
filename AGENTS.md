# AGENTS.md

GreenQuote: a solar financing pre-qualification app. Next.js 16 (App Router), Auth.js v5, Postgres 17 with Drizzle, Zod, Tailwind. See README.md for setup and docs/api.md for the API.

Next.js 16 differs from older versions (`proxy.ts` instead of middleware, async `params`, generated `PageProps`/`RouteContext` types). Check the guides in `node_modules/next/dist/docs/` before using an API you're unsure of.

## Commands

- `pnpm check`: lint, format check, typecheck and unit tests. Run it before every commit.
- `pnpm test:int`: integration tests (needs `docker compose up -d db`).
- `pnpm test:e2e`: Playwright (run `pnpm db:migrate && pnpm db:seed` first).
- `pnpm format`: format with oxfmt.
- `pnpm db:generate` after changing `src/lib/db/schema.ts`, then `pnpm db:migrate`.

## Where code goes

- `src/features/<feature>/`: domain code (schema, service, components) for `quotes` and `auth`.
- `src/lib/`: shared infrastructure only (db, env, logger, http, api client). It must not import runtime code from `features/`. Type-only imports are fine: `lib/db/schema.ts` types its columns with `Offer` and `RiskBand`.
- `src/app/`: routes. Keep route handlers and pages thin; put logic in the feature's service.
- Server-only modules start with `import "server-only";`.

## Rules

- Authorization lives in the services, which take the current user as `viewer`. A quote the viewer can't see returns 404, never 403.
- Validate input with the feature's Zod schema on both client and server.
- Write the failing test first, then the code.
- Work on a branch and keep commits small, with a clear message.
