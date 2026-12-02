"use client";

import { useRouter } from "next/navigation";
import { useState, type SubmitEvent } from "react";
import { Field } from "@/components/field";
import { fieldErrors, registerSchema } from "@/lib/validation";
import { signInWithPassword } from "../sign-in";

type Errors = Record<string, string[] | undefined>;

export function RegisterForm() {
  const router = useRouter();
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = registerSchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }

    setSubmitting(true);
    setErrors({});
    setFormError(undefined);
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(parsed.data),
    });

    if (!response.ok) {
      const { error } = await response.json();
      setErrors(error.fields ?? {});
      setFormError(error.fields ? undefined : error.message);
      setSubmitting(false);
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
      <div role="alert" aria-live="assertive">
        {formError && <p className="rounded-md bg-red-50 p-3 text-red-800">{formError}</p>}
      </div>
      <Field
        label="Full name"
        name="fullName"
        autoComplete="name"
        required
        error={errors.fullName?.[0]}
      />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        error={errors.email?.[0]}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters."
        required
        error={errors.password?.[0]}
      />
      <button type="submit" className="btn w-full" disabled={submitting}>
        {submitting ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
