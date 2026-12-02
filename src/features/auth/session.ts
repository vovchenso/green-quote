import "server-only";
import { forbidden, redirect } from "next/navigation";
import { cache } from "react";
import { getSessionUser, type SessionUser } from "@/features/auth/current-user";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { findUserById } from "@/features/auth/users";

/**
 * Authorization guards. Every protected route handler and page calls one of these;
 * proxy.ts only improves UX and is not relied on for security.
 */
export type { SessionUser };

/**
 * The signed-in user, re-read from the database so a deleted account is signed out
 * and role changes apply immediately. Cached per request.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const claims = await getSessionUser();
  if (!claims) return null;

  const user = await findUserById(claims.id);
  if (!user) return null;
  return { id: user.id, email: user.email, name: user.fullName, role: user.role };
});

/** For API route handlers: throws errors that withLogging maps to 401/403. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new UnauthorizedError();
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "admin") throw new ForbiddenError();
  return user;
}

/**
 * For pages: redirects to sign-in (coming back to `returnTo` afterwards), or renders the 403 page.
 * Pages pass their own path because server components cannot read the request URL.
 */
export async function requirePageUser(returnTo: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?callbackUrl=${encodeURIComponent(returnTo)}`);
  return user;
}

export async function requirePageAdmin(returnTo: string): Promise<SessionUser> {
  const user = await requirePageUser(returnTo);
  if (user.role !== "admin") forbidden();
  return user;
}
