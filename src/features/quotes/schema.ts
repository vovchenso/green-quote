import { z } from "zod";
import { emailSchema, fullNameSchema, hasNoNul, NUL_MESSAGE } from "@/lib/validation";
import { calculateSystemPrice, MIN_PRINCIPAL } from "./pricing";

/** Quote request rules, shared by the browser form and POST /api/quotes. */

/**
 * True when the number is exactly the closest double to some whole number of cents. Strict, so
 * values a hair off a cent (6699.999999999999) are rejected rather than rounded later.
 */
const hasAtMostTwoDecimals = (value: number) => Math.round(value * 100) / 100 === value;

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
    const systemPrice = calculateSystemPrice(input.systemSizeKw);
    const fail = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });

    if (systemPrice < MIN_PRINCIPAL) {
      fail("systemSizeKw", `System price must be at least €${MIN_PRINCIPAL}`);
    } else if (input.downPayment >= systemPrice) {
      fail("downPayment", "Down payment must be less than the system price");
    } else if (systemPrice - input.downPayment < MIN_PRINCIPAL) {
      fail("downPayment", `Leave at least €${MIN_PRINCIPAL} to finance`);
    }
  });

export type QuoteFormValues = z.input<typeof quoteInputSchema>;
export type QuoteInput = z.output<typeof quoteInputSchema>;
