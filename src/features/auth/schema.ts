import { z } from "zod";
import { emailSchema, fullNameSchema } from "@/lib/validation";

/** Registration and sign-in rules, shared by the browser forms and the API. */

export const registerSchema = z.object({
  fullName: fullNameSchema,
  email: emailSchema,
  password: z
    .string()
    .min(8, "Use at least 8 characters")
    // bcrypt only uses the first 72 bytes; accented or non-Latin characters take 2–4 bytes each.
    .refine((value) => new TextEncoder().encode(value).length <= 72, "Password is too long"),
});

export type RegisterInput = z.output<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password"),
});
