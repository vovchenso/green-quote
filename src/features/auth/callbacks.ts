import type { NextAuthConfig } from "next-auth";

/**
 * Puts the user id and role into the JWT at sign-in and onto the session. The role here is only
 * a hint: getCurrentUser (session.ts) re-reads it from the database on every request.
 */
export const authCallbacks = {
  jwt({ token, user }) {
    if (user) {
      token.id = user.id;
      token.role = user.role;
    }
    return token;
  },
  session({ session, token }) {
    // The JWT payload is untyped in Auth.js v5; narrow it explicitly.
    session.user.id = String(token.id);
    session.user.role = token.role === "admin" ? "admin" : "user";
    return session;
  },
} satisfies NextAuthConfig["callbacks"];
