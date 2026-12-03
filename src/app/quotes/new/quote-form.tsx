"use client";

import { useRouter } from "next/navigation";
import type { SubmitEvent } from "react";
import { Field } from "@/components/form/field";
import { FormAlert } from "@/components/form/form-alert";
import { useSubmitState } from "@/hooks/use-submit-state";
import { postJson } from "@/lib/api-client";
import type { Quote } from "@/features/quotes/types";
import { fieldErrors } from "@/lib/validation";
import { quoteInputSchema } from "@/features/quotes/schema";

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
  const submit = useSubmitState();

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
      submit.invalid(fieldErrors(parsed.error));
      return;
    }

    submit.start();
    const result = await postJson<Quote>("/api/quotes", parsed.data);
    if (!result.ok) {
      submit.fail(result.error);
      return;
    }
    router.push(`/quotes/${result.data.id}`);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <FormAlert message={submit.formError} />
      <Field
        label="Full name"
        name="fullName"
        autoComplete="name"
        defaultValue={defaultFullName}
        required
        error={submit.fieldErrors.fullName?.[0]}
      />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={defaultEmail}
        required
        error={submit.fieldErrors.email?.[0]}
      />
      <Field
        label="Address"
        name="address"
        autoComplete="street-address"
        required
        error={submit.fieldErrors.address?.[0]}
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
          error={submit.fieldErrors.monthlyConsumptionKwh?.[0]}
        />
        <Field
          label="System size (kW)"
          name="systemSizeKw"
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          required
          error={submit.fieldErrors.systemSizeKw?.[0]}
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
        error={submit.fieldErrors.downPayment?.[0]}
      />
      <button type="submit" className="btn" disabled={submit.submitting}>
        {submit.submitting ? "Calculating…" : "Get pre-qualification"}
      </button>
    </form>
  );
}
