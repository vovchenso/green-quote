import { signIn } from "next-auth/react";

/** Signs in with the Credentials provider without a full-page redirect. */
export async function signInWithPassword(email: string, password: string): Promise<boolean> {
  const result = await signIn("credentials", { email, password, redirect: false });
  return !result?.error;
}
