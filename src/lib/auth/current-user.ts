import { auth } from "@/lib/auth/config";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
}

/** The only place that reads the Auth.js session; everything else goes through session.ts. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await auth();
  const user = session?.user;
  if (!user?.id || !user.email || !user.role) return null;
  return { id: user.id, email: user.email, name: user.name ?? user.email, role: user.role };
}
