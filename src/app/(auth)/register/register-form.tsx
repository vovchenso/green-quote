"use client";

import { useRouter } from "next/navigation";
import type { SubmitEvent } from "react";
import { Field } from "@/components/form/field";
import { FormAlert } from "@/components/form/form-alert";
import { useSubmitState } from "@/hooks/use-submit-state";
import { postJson } from "@/lib/api-client";
import { fieldErrors } from "@/lib/validation";
import { registerSchema } from "@/features/auth/schema";
import { signInWithPassword } from "@/features/auth/sign-in";

export function RegisterForm() {
  const router = useRouter();
  const submit = useSubmitState();

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = registerSchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) {
      submit.invalid(fieldErrors(parsed.error));
      return;
    }

    submit.start();
    const result = await postJson("/api/auth/register", parsed.data);
    if (!result.ok) {
      submit.fail(result.error);
      return;
    }

    if (await signInWithPassword(parsed.data.email, parsed.data.password)) {
      router.push("/quotes/new");
      router.refresh();
    } else {
      router.push("/login");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <FormAlert message={submit.formError} />
      <Field
        label="Full name"
        name="fullName"
        autoComplete="name"
        required
        error={submit.fieldErrors.fullName?.[0]}
      />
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
        autoComplete="new-password"
        hint="At least 8 characters."
        required
        error={submit.fieldErrors.password?.[0]}
      />
      <button type="submit" className="btn w-full" disabled={submit.submitting}>
        {submit.submitting ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
