import "server-only";
import { z } from "zod";

/**
 * Server configuration, validated once so a missing or malformed variable fails at startup
 * with a clear message instead of on the first request. See .env.example.
 */
const envSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/, error: "Must be a postgres:// URL" }),
  // Read by Auth.js itself; checked here so the server refuses to start without it.
  AUTH_SECRET: z.string({ error: "Required" }).min(32, "Use at least 32 characters"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
});

export type Env = z.output<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;

  const problems = result.error.issues.map(
    (issue) => `  - ${issue.path.join(".")}: ${issue.message}`,
  );
  throw new Error(`Invalid environment configuration:\n${problems.join("\n")}`);
}

/**
 * SKIP_ENV_VALIDATION is only for building the Docker image, where secrets aren't available.
 * The running server always validates (see src/instrumentation.ts).
 */
export const env: Env = process.env.SKIP_ENV_VALIDATION
  ? (process.env as unknown as Env)
  : parseEnv(process.env);
