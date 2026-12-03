"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface NavItem {
  href: string;
  label: string;
}

/**
 * The menu link for the current page: the longest href that equals the path or is a parent
 * section of it, so /quotes/<id> highlights "My quotes" but /quotes/new highlights "New quote".
 */
export function activeHref(pathname: string, items: NavItem[]): string | undefined {
  return items
    .map((item) => item.href)
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .toSorted((a, b) => b.length - a.length)[0];
}

/** Client component only because the active item depends on the current path. */
export function NavLinks({ items }: { items: NavItem[] }) {
  const active = activeHref(usePathname(), items);

  return (
    <ul className="order-last flex w-full flex-wrap justify-center gap-2 md:order-none md:w-auto">
      {items.map((item) => (
        <li key={item.href}>
          <Link
            href={item.href}
            className="btn-outline"
            aria-current={item.href === active ? "page" : undefined}
          >
            {item.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
