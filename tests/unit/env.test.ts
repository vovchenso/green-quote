import { describe, expect, it } from "vitest";
import { parseEnv } from "@/lib/env";

const valid = {
  DATABASE_URL: "postgres://greenquote:greenquote@localhost:5432/greenquote",
  AUTH_SECRET: "a".repeat(32),
};

describe("parseEnv", () => {
  it("accepts a valid environment and defaults LOG_LEVEL to info", () => {
    expect(parseEnv(valid)).toEqual({ ...valid, LOG_LEVEL: "info" });
  });

  it("ignores unrelated variables", () => {
    expect(parseEnv({ ...valid, PATH: "/usr/bin" })).not.toHaveProperty("PATH");
  });

  it.each([
    [{ DATABASE_URL: undefined }, "DATABASE_URL"],
    [{ DATABASE_URL: "mysql://localhost/db" }, "DATABASE_URL"],
    [{ AUTH_SECRET: undefined }, "AUTH_SECRET"],
    [{ AUTH_SECRET: "too-short" }, "AUTH_SECRET"],
    [{ LOG_LEVEL: "loud" }, "LOG_LEVEL"],
  ])("rejects %o and names %s in the error", (override, variable) => {
    expect(() => parseEnv({ ...valid, ...override })).toThrow(
      new RegExp(`Invalid environment configuration[\\s\\S]*${variable}`),
    );
  });
});
