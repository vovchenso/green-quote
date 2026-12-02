"use client";

import { useRouter } from "next/navigation";
import { useState, type SubmitEvent } from "react";
import { Field } from "@/components/field";
import { signInWithPassword } from "../sign-in";

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setError(undefined);

    const ok = await signInWithPassword(String(form.get("email")), String(form.get("password")));
    if (!ok) {
      setError("Invalid email or password");
      setSubmitting(false);
      return;
    }
    router.push(callbackUrl);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div role="alert" aria-live="assertive">
        {error && <p className="rounded-md bg-red-50 p-3 text-red-800">{error}</p>}
      </div>
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      <button type="submit" className="btn w-full" disabled={submitting}>
        {submitting ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
