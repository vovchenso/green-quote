import { z } from "zod";

/** Building blocks shared by feature schemas, which run in both the browser and the API. */

/** Postgres text columns can't store NUL, so reject it here (400) instead of failing the insert (500). */
export const hasNoNul = (value: string) => !value.includes("\0");
export const NUL_MESSAGE = "Remove invalid characters";

export const fullNameSchema = z
  .string()
  .trim()
  .min(1, "Enter your full name")
  .max(120, "Use at most 120 characters")
  .refine(hasNoNul, NUL_MESSAGE);

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Use at most 254 characters")
  .pipe(z.email("Enter a valid email address"));

export function fieldErrors(error: z.ZodError): Record<string, string[]> {
  return z.flattenError(error).fieldErrors as Record<string, string[]>;
}
