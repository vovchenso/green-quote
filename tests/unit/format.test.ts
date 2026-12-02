import { describe, expect, it } from "vitest";
import { formatApr, formatDate, formatEur } from "@/lib/format";

describe("formatEur", () => {
  it.each([
    [7200, "€7,200.00"],
    [64.3, "€64.30"],
  ])("formats %d as %s", (amount, expected) => {
    expect(formatEur(amount)).toBe(expected);
  });
});

describe("formatApr", () => {
  it.each([
    [0.069, "6.9%"],
    [0.119, "11.9%"],
  ])("formats %d as %s", (apr, expected) => {
    expect(formatApr(apr)).toBe(expected);
  });
});

describe("formatDate", () => {
  it("formats an ISO timestamp as a short date", () => {
    expect(formatDate("2026-12-02T10:00:00.000Z")).toBe("2 Dec 2026");
  });
});
