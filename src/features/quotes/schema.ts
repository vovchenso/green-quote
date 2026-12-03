import { z } from "zod";
import { emailSchema, fullNameSchema, hasNoNul, NUL_MESSAGE } from "@/lib/validation";
import { calculateSystemPrice } from "./pricing";

/** Quote request rules, shared by the browser form and POST /api/quotes. */

const hasAtMostTwoDecimals = (value: number) =>
  Math.abs(value * 100 - Math.round(value * 100)) < 1e-9;

const number = () =>
  z.number({
    // JSON numbers like 1e400 parse to ±Infinity, which zod rejects as "not a number".
    error: ({ input }) =>
      input === Infinity || input === -Infinity ? "Number is out of range" : "Enter a number",
  });

export const quoteInputSchema = z
  .object({
    fullName: fullNameSchema,
    email: emailSchema,
    address: z
      .string()
      .trim()
      .min(5, "Enter your full address")
      .max(300, "Use at most 300 characters")
      .refine(hasNoNul, NUL_MESSAGE),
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
