import { z } from "zod";
import { calculateSystemPrice } from "@/lib/pricing";

/** Shared by the browser form and the API, so both enforce the same rules. */

const hasAtMostTwoDecimals = (value: number) =>
  Math.abs(value * 100 - Math.round(value * 100)) < 1e-9;

const number = () =>
  z.number({
    // JSON numbers like 1e400 parse to ±Infinity, which zod rejects as "not a number".
    error: ({ input }) =>
      input === Infinity || input === -Infinity ? "Number is out of range" : "Enter a number",
  });

const fullName = z
  .string()
  .trim()
  .min(1, "Enter your full name")
  .max(120, "Use at most 120 characters");

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"));

export const quoteInputSchema = z
  .object({
    fullName,
    email,
    address: z
      .string()
      .trim()
      .min(5, "Enter your full address")
      .max(300, "Use at most 300 characters"),
    monthlyConsumptionKwh: number()
      .min(0, "Must be 0 or more")
      .max(100_000, "Must be at most 100,000 kWh")
      .refine(hasAtMostTwoDecimals, "Use at most 2 decimal places"),
    systemSizeKw: number()
      .gt(0, "Must be greater than 0")
      .max(100, "Must be at most 100 kW")
      .refine(hasAtMostTwoDecimals, "Use at most 2 decimal places"),
    downPayment: number()
      .min(0, "Must be 0 or more")
      .refine(hasAtMostTwoDecimals, "Use at most 2 decimal places")
      .default(0),
  })
  .superRefine((input, ctx) => {
    if (input.downPayment >= calculateSystemPrice(input.systemSizeKw)) {
      ctx.addIssue({
        code: "custom",
        path: ["downPayment"],
        message: "Down payment must be less than the system price",
      });
    }
  });

export type QuoteFormValues = z.input<typeof quoteInputSchema>;
export type QuoteInput = z.output<typeof quoteInputSchema>;

export const registerSchema = z.object({
  fullName,
  email,
  password: z
    .string()
    .min(8, "Use at least 8 characters")
    // bcrypt only uses the first 72 bytes; accented or non-Latin characters take 2–4 bytes each.
    .refine((value) => new TextEncoder().encode(value).length <= 72, "Password is too long"),
});

export type RegisterInput = z.output<typeof registerSchema>;

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password"),
});

export function fieldErrors(error: z.ZodError): Record<string, string[]> {
  return z.flattenError(error).fieldErrors as Record<string, string[]>;
}
