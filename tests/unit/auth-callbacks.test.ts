import { describe, expect, it } from "vitest";
import { authCallbacks } from "@/features/auth/callbacks";

// Auth.js passes much richer objects; the callbacks only read these fields.
const jwt = (args: { token: Record<string, unknown>; user?: Record<string, unknown> }) =>
  authCallbacks.jwt(args as never);
const session = (token: Record<string, unknown>) =>
  authCallbacks.session({ session: { user: {} }, token } as never) as unknown as {
    user: { id: string; role: string };
  };

describe("authCallbacks.jwt", () => {
  it("stores the user id and role in the token at sign-in", () => {
    const token = jwt({ token: { sub: "x" }, user: { id: "u1", role: "admin" } });

    expect(token).toMatchObject({ id: "u1", role: "admin" });
  });

  it("leaves the token unchanged on later requests", () => {
    const token = { id: "u1", role: "user" };

    expect(jwt({ token })).toEqual(token);
  });
});

describe("authCallbacks.session", () => {
  it("copies the id and role onto the session user", () => {
    expect(session({ id: "u1", role: "admin" }).user).toMatchObject({ id: "u1", role: "admin" });
  });

  it("treats any role other than admin as user", () => {
    expect(session({ id: "u1", role: "superuser" }).user.role).toBe("user");
    expect(session({ id: "u1" }).user.role).toBe("user");
  });
});
