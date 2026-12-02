import { describe, expect, it } from "vitest";
import { activeHref } from "@/lib/nav";

const hrefs = ["/quotes/new", "/quotes", "/admin/quotes"];

describe("activeHref", () => {
  it.each([
    ["/quotes/new", "/quotes/new"],
    ["/quotes", "/quotes"],
    ["/quotes/8f9c1a52-1d7e-4c38-9a53-2f5c7b0e1a11", "/quotes"],
    ["/admin/quotes", "/admin/quotes"],
  ])("on %s highlights %s", (pathname, expected) => {
    expect(activeHref(pathname, hrefs)).toBe(expected);
  });

  it.each(["/", "/login", "/quotesx"])("highlights nothing on %s", (pathname) => {
    expect(activeHref(pathname, hrefs)).toBeUndefined();
  });
});
