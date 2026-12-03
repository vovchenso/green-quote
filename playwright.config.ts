import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

if (existsSync(".env")) process.loadEnvFile(".env");

const PORT = 3100;

// Same server and credentials as DATABASE_URL, but its own database, reset before every run.
const e2eDatabaseUrl = new URL(
  process.env.DATABASE_URL ?? "postgres://greenquote:greenquote@localhost:5432/greenquote",
);
e2eDatabaseUrl.pathname = "/greenquote_e2e";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `pnpm exec tsx --conditions=react-server tests/e2e/setup-db.mts && pnpm build && pnpm start -p ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: !process.env.CI,
    env: {
      // Auth.js needs the public URL in production mode; this overrides AUTH_URL from .env.
      AUTH_URL: `http://localhost:${PORT}`,
      DATABASE_URL: e2eDatabaseUrl.toString(),
    },
    timeout: 180_000,
  },
});
