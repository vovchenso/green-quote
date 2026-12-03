import { describe, expect, it, vi } from "vitest";
import { createAuthLogger } from "@/features/auth/auth-logger";

// Auth.js errors carry their kind in `type` (importing next-auth itself doesn't work under Vitest).
const credentialsSignin = () =>
  Object.assign(new Error("CredentialsSignin"), { type: "CredentialsSignin" });

type LogFn = (fields: object, message: string) => void;
const fakeLog = () => ({ error: vi.fn<LogFn>(), warn: vi.fn<LogFn>(), debug: vi.fn<LogFn>() });

describe("createAuthLogger", () => {
  it("doesn't report a wrong password as a server error", () => {
    const log = fakeLog();

    createAuthLogger(log).error(credentialsSignin());

    expect(log.error).not.toHaveBeenCalled();
  });

  it("logs other Auth.js errors as structured errors", () => {
    const log = fakeLog();
    const error = new Error("JWTSessionError");

    createAuthLogger(log).error(error);

    expect(log.error).toHaveBeenCalledWith({ err: error }, "auth.error");
  });

  it("logs warnings with their code", () => {
    const log = fakeLog();

    createAuthLogger(log).warn("debug-enabled");

    expect(log.warn).toHaveBeenCalledWith({ code: "debug-enabled" }, "auth.warning");
  });
});
