import "server-only";

interface Log {
  error(fields: object, message: string): void;
  warn(fields: object, message: string): void;
  debug(fields: object, message: string): void;
}

/** Sends Auth.js's own logs to pino as JSON instead of its default plain-text console output. */
export function createAuthLogger(log: Log) {
  return {
    error(error: Error) {
      // A wrong password isn't a server error; authorize() already logs it as auth.sign_in_failed.
      if ((error as { type?: string }).type === "CredentialsSignin") return;
      log.error({ err: error }, "auth.error");
    },
    warn(code: string) {
      log.warn({ code }, "auth.warning");
    },
    debug(message: string, metadata?: unknown) {
      log.debug({ metadata }, `auth.debug: ${message}`);
    },
  };
}
