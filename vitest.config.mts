import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

if (existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
  plugins: [tsconfigPaths()],
  resolve: {
    // "server-only" throws outside React Server environments; tests run server code directly.
    alias: {
      "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)),
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["tests/unit/**/*.test.ts"],
          environment: "node",
          // Unit tests never connect anywhere, so they need no real configuration.
          env: { LOG_LEVEL: "silent", SKIP_ENV_VALIDATION: "1" },
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          environment: "node",
          globalSetup: ["tests/integration/setup/global-setup.ts"],
          setupFiles: ["tests/integration/setup/session-mock.ts"],
          env: { DATABASE_URL: process.env.TEST_DATABASE_URL ?? "", LOG_LEVEL: "silent" },
          fileParallelism: false,
        },
      },
    ],
  },
});
