"use client";

import { useRouter } from "next/navigation";
import { useState, type SubmitEvent } from "react";
import { Field } from "@/components/field";
import { fieldErrors, quoteInputSchema } from "@/lib/validation";

type Errors = Record<string, string[] | undefined>;

interface QuoteFormProps {
  defaultFullName: string;
  defaultEmail: string;
}

/** Number inputs give strings; empty stays undefined so "required" and "optional" both validate correctly. */
function toNumber(value: FormDataEntryValue | null): number | undefined {
  const text = String(value ?? "").trim();
  return text === "" ? undefined : Number(text);
}

export function QuoteForm({ defaultFullName, defaultEmail }: QuoteFormProps) {
  const router = useRouter();
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = quoteInputSchema.safeParse({
      fullName: form.get("fullName"),
      email: form.get("email"),
      address: form.get("address"),
      monthlyConsumptionKwh: toNumber(form.get("monthlyConsumptionKwh")),
      systemSizeKw: toNumber(form.get("systemSizeKw")),
      downPayment: toNumber(form.get("downPayment")),
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }

    setSubmitting(true);
    setErrors({});
    setFormError(undefined);
    try {
      const response = await fetch("/api/quotes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const body = await response.json();
      if (!response.ok) {
        setErrors(body.error?.fields ?? {});
        setFormError(body.error?.fields ? undefined : body.error?.message);
        setSubmitting(false);
        return;
      }
      router.push(`/quotes/${body.id}`);
    } catch {
      setFormError("Could not reach the server. Please try again.");
      setSubmitting(false);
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
        defaultValue={defaultFullName}
        required
        error={errors.fullName?.[0]}
      />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={defaultEmail}
        required
        error={errors.email?.[0]}
      />
      <Field
        label="Address"
        name="address"
        autoComplete="street-address"
        required
        error={errors.address?.[0]}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Monthly consumption (kWh)"
          name="monthlyConsumptionKwh"
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          required
          error={errors.monthlyConsumptionKwh?.[0]}
        />
        <Field
          label="System size (kW)"
          name="systemSizeKw"
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          required
          error={errors.systemSizeKw?.[0]}
        />
      </div>
      <Field
        label="Down payment (€, optional)"
        name="downPayment"
        type="number"
        inputMode="decimal"
        min={0}
        step="0.01"
        hint="Must be less than the system price (€1,200 per kW)."
        error={errors.downPayment?.[0]}
      />
      <button type="submit" className="btn" disabled={submitting}>
        {submitting ? "Calculating…" : "Get pre-qualification"}
      </button>
    </form>
  );
}
