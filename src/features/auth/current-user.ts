import "server-only";
import { auth } from "@/features/auth/config";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
}

/**
 * The only place that reads the Auth.js session: returns the claims stored in the JWT cookie.
 * Use getCurrentUser from session.ts, which also checks the user still exists.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth();
  const user = session?.user;
  if (!user?.id || !user.email || !user.role) return null;
  return { id: user.id, email: user.email, name: user.name ?? user.email, role: user.role };
}
