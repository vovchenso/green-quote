import "server-only";
import pino from "pino";
import { env } from "@/lib/env";

/**
 * Error serializer that never logs SQL parameter values: Drizzle puts every bound value
 * (names, emails, password hashes) into a failed query's message and stack.
 */
export function serializeError(error: unknown): Record<string, unknown> {
  if (!(error instanceof Error)) return { message: String(error) };

  const cause = error.cause instanceof Error ? error.cause : undefined;
  const serializedCause = cause && {
    type: cause.name,
    message: cause.message,
    code: (cause as { code?: string }).code,
  };

  if ("query" in error && "params" in error) {
    return {
      type: error.name,
      message: "Database query failed",
      query: error.query,
      cause: serializedCause,
    };
  }
  return { type: error.name, message: error.message, stack: error.stack, cause: serializedCause };
}

export const logger = pino({
  level: env.LOG_LEVEL ?? "info",
  base: { service: "greenquote" },
  serializers: { err: serializeError },
  redact: {
    paths: [
      "password",
      "passwordHash",
      "*.password",
      "*.passwordHash",
      "req.headers.authorization",
      "req.headers.cookie",
    ],
    censor: "[redacted]",
  },
});
