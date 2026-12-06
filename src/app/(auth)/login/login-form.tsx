"use client";

import { useRouter } from "next/navigation";
import type { SubmitEvent } from "react";
import { Field } from "@/components/form/field";
import { FormAlert } from "@/components/form/form-alert";
import { useSubmitState } from "@/hooks/use-submit-state";
import { fieldErrors } from "@/lib/validation";
import { loginSchema } from "@/features/auth/schema";
import { signInWithPassword } from "@/features/auth/sign-in";

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const router = useRouter();
  const submit = useSubmitState();

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = loginSchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) {
      submit.invalid(fieldErrors(parsed.error));
      return;
    }

    submit.start();
    const ok = await signInWithPassword(parsed.data.email, parsed.data.password);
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
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        error={submit.fieldErrors.email?.[0]}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        error={submit.fieldErrors.password?.[0]}
      />
      <button type="submit" className="btn w-full" disabled={submit.submitting}>
        {submit.submitting ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
