import { describe, expect, it } from "vitest";
import { safeCallbackUrl } from "@/features/auth/redirects";

describe("safeCallbackUrl", () => {
  it("keeps a same-origin path", () => {
    expect(safeCallbackUrl("/quotes/123")).toBe("/quotes/123");
  });

  it.each([
    null,
    undefined,
    "",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/\n/evil.example",
    "/\r/evil.example",
  ])("falls back for %s", (value) => {
    expect(safeCallbackUrl(value)).toBe("/quotes/new");
  });
});
