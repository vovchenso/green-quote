"use client";

import { useRouter } from "next/navigation";
import type { SubmitEvent } from "react";
import { Field } from "@/components/form/field";
import { FormAlert } from "@/components/form/form-alert";
import { useSubmitState } from "@/hooks/use-submit-state";
import { signInWithPassword } from "@/features/auth/sign-in";

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const router = useRouter();
  const submit = useSubmitState();

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    submit.start();

    const ok = await signInWithPassword(String(form.get("email")), String(form.get("password")));
    if (!ok) {
      submit.fail({ message: "Invalid email or password" });
      return;
    }
    router.push(callbackUrl);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <FormAlert message={submit.formError} />
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      <button type="submit" className="btn w-full" disabled={submit.submitting}>
        {submit.submitting ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
