"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { activeHref } from "@/lib/nav";

interface NavItem {
  href: string;
  label: string;
}

/** Client component only because the active item depends on the current path. */
export function NavLinks({ items }: { items: NavItem[] }) {
  const active = activeHref(
    usePathname(),
    items.map((item) => item.href),
  );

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
