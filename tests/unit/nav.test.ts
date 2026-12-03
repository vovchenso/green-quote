import { describe, expect, it } from "vitest";
import { activeHref, type NavItem } from "@/components/nav/nav-links";

const items: NavItem[] = [
  { href: "/quotes/new", label: "New quote" },
  { href: "/quotes", label: "My quotes" },
  { href: "/admin/quotes", label: "Admin" },
];

describe("activeHref", () => {
  it.each([
    ["/quotes/new", "/quotes/new"],
    ["/quotes", "/quotes"],
    ["/quotes/8f9c1a52-1d7e-4c38-9a53-2f5c7b0e1a11", "/quotes"],
    ["/admin/quotes", "/admin/quotes"],
  ])("on %s highlights %s", (pathname, expected) => {
    expect(activeHref(pathname, items)).toBe(expected);
  });

  it.each(["/", "/login", "/quotesx"])("highlights nothing on %s", (pathname) => {
    expect(activeHref(pathname, items)).toBeUndefined();
  });
});
