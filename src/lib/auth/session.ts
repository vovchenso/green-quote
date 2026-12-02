import { forbidden, redirect } from "next/navigation";
import { getCurrentUser, type SessionUser } from "@/lib/auth/current-user";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";

/**
 * Authorization guards. Every protected route handler and page calls one of these;
 * proxy.ts only improves UX and is not relied on for security.
 */
export { getCurrentUser, type SessionUser };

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

/** For pages: redirects to sign-in, or renders the 403 page. */
export async function requirePageUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requirePageAdmin(): Promise<SessionUser> {
  const user = await requirePageUser();
  if (user.role !== "admin") forbidden();
  return user;
}
