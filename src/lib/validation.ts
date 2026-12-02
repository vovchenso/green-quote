import { z } from "zod";

/** Building blocks shared by feature schemas, which run in both the browser and the API. */

export const fullNameSchema = z
  .string()
  .trim()
  .min(1, "Enter your full name")
  .max(120, "Use at most 120 characters");

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address"));

export function fieldErrors(error: z.ZodError): Record<string, string[]> {
  return z.flattenError(error).fieldErrors as Record<string, string[]>;
}
