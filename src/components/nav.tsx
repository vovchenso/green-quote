import Link from "next/link";
import { signOut } from "@/lib/auth/config";
import { getCurrentUser } from "@/lib/auth/session";

async function signOutAction() {
  "use server";
  await signOut({ redirectTo: "/login" });
}

export async function Nav() {
  const user = await getCurrentUser();

  return (
    <header className="border-b border-slate-200 bg-white">
      <nav
        aria-label="Main"
        className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-4 gap-y-2 p-4"
      >
        <Link href="/" className="mr-auto text-lg font-semibold text-emerald-800">
          GreenQuote
        </Link>
        {user ? (
          <>
            <Link href="/quotes/new" className="link">
              New quote
            </Link>
            <Link href="/quotes" className="link">
              My quotes
            </Link>
            {user.role === "admin" && (
              <Link href="/admin/quotes" className="link">
                Admin
              </Link>
            )}
            <span className="text-sm text-slate-600">{user.name}</span>
            <form action={signOutAction}>
              <button type="submit" className="link">
                Sign out
              </button>
            </form>
          </>
        ) : (
          <>
            <Link href="/login" className="link">
              Sign in
            </Link>
            <Link href="/register" className="link">
              Register
            </Link>
          </>
        )}
      </nav>
    </header>
  );
}
