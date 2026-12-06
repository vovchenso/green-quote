import { describe, expect, it } from "vitest";
import { registerSchema } from "@/features/auth/schema";
import { fieldErrors } from "@/lib/validation";

describe("registerSchema", () => {
  const user = { fullName: "Ann Lee", email: "ann@example.com" };

  it("rejects a password shorter than 8 characters", () => {
    const result = registerSchema.safeParse({ ...user, password: "1234567" });

    expect(result.success).toBe(false);
    expect(fieldErrors(result.error!)).toHaveProperty("password");
  });

  it("rejects a password longer than 72 bytes even when it is under 72 characters", () => {
    const result = registerSchema.safeParse({ ...user, password: "é".repeat(37) }); // 74 bytes

    expect(result.success).toBe(false);
    expect(fieldErrors(result.error!)).toHaveProperty("password");
  });

  it("accepts a 72 byte password", () => {
    expect(registerSchema.safeParse({ ...user, password: "a".repeat(72) }).success).toBe(true);
  });

  it("rejects a NUL character in the full name", () => {
    const result = registerSchema.safeParse({ ...user, fullName: "Ann\u0000 Lee" });

    expect(fieldErrors(result.error!).fullName).toEqual(["Remove invalid characters"]);
  });

  it("rejects a NUL character in the email", () => {
    expect(registerSchema.safeParse({ ...user, email: "ann\u0000@example.com" }).success).toBe(
      false,
    );
  });

  it("rejects an email longer than 254 characters", () => {
    const email = `${"a".repeat(243)}@example.com`; // 255 characters

    expect(
      fieldErrors(registerSchema.safeParse({ ...user, email, password: "12345678" }).error!),
    ).toHaveProperty("email");
  });

  it("accepts a 254 character email", () => {
    const email = `${"a".repeat(242)}@example.com`;

    expect(registerSchema.safeParse({ ...user, email, password: "12345678" }).success).toBe(true);
  });

  it("accepts an 8 character password", () => {
    expect(registerSchema.safeParse({ ...user, password: "12345678" }).success).toBe(true);
  });
});
