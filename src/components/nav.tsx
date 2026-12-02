import Link from "next/link";
import { signOut } from "@/lib/auth/config";
import { getCurrentUser } from "@/lib/auth/session";

async function signOutAction() {
  "use server";
  await signOut({ redirectTo: "/login" });
}

export async function Nav() {
  const user = await getCurrentUser();
  // Signed-out visitors only see the logo; the sign-in and register pages link to each other.
  const items = user
    ? [
        { href: "/quotes/new", label: "New quote" },
        { href: "/quotes", label: "My quotes" },
        ...(user.role === "admin" ? [{ href: "/admin/quotes", label: "Admin" }] : []),
      ]
    : [];

  return (
    <header className="border-b border-slate-200 bg-white">
      <nav
        aria-label="Main"
        className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 p-4 md:grid md:grid-cols-[1fr_auto_1fr]"
      >
        <Link href="/" className="justify-self-start text-lg font-semibold text-emerald-800">
          GreenQuote
        </Link>
        {items.length > 0 && (
          <ul className="order-last flex w-full flex-wrap justify-center gap-2 md:order-none md:w-auto">
            {items.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="btn-outline">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-center gap-3 justify-self-end">
          {user && (
            <>
              <span className="text-sm text-slate-600">{user.name}</span>
              <form action={signOutAction}>
                <button type="submit" className="link">
                  Sign out
                </button>
              </form>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
