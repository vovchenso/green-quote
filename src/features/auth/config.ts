import "server-only";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { logger } from "@/lib/logger";
import { verifyCredentials } from "@/features/auth/users";
import { loginSchema } from "@/features/auth/schema";
import { createAuthLogger } from "./auth-logger";
import { authCallbacks } from "./callbacks";

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  logger: createAuthLogger(logger),
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await verifyCredentials(parsed.data.email, parsed.data.password);
        if (!user) {
          logger.info("auth.sign_in_failed");
          return null;
        }
        logger.info({ userId: user.id }, "auth.signed_in");
        return { id: user.id, email: user.email, name: user.fullName, role: user.role };
      },
    }),
  ],
  callbacks: authCallbacks,
});
