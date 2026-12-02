import { beforeEach, vi } from "vitest";
import type { SessionUser } from "@/lib/auth/current-user";

/**
 * Replaces the single module that talks to Auth.js, so route handlers and
 * the real guards in session.ts (including the database lookup) run against a chosen user.
 */
const session = vi.hoisted(() => ({ user: null as SessionUser | null }));

vi.mock("@/lib/auth/current-user", () => ({
  getSessionUser: async () => session.user,
}));

beforeEach(() => {
  session.user = null;
});

export function signInAs(user: SessionUser | null): void {
  session.user = user;
}
