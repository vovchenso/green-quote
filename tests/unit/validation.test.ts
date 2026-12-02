import { describe, expect, it } from "vitest";
import { fieldErrors, quoteInputSchema, registerSchema } from "@/lib/validation";

const valid = {
  fullName: "Ann Lee",
  email: "Ann@Example.com",
  address: "1 Solar Street, Dublin",
  monthlyConsumptionKwh: 450,
  systemSizeKw: 6,
};

describe("quoteInputSchema", () => {
  it("accepts a valid input, lowercases email and defaults downPayment to 0", () => {
    expect(quoteInputSchema.parse(valid)).toEqual({
      ...valid,
      email: "ann@example.com",
      downPayment: 0,
    });
  });

  it.each([
    [{ systemSizeKw: "6" }, "systemSizeKw"],
    [{ systemSizeKw: null }, "systemSizeKw"],
    [{ systemSizeKw: 0 }, "systemSizeKw"],
    [{ systemSizeKw: 100.01 }, "systemSizeKw"],
    [{ systemSizeKw: 6.123 }, "systemSizeKw"],
    [{ systemSizeKw: Number.NaN }, "systemSizeKw"],
    [{ monthlyConsumptionKwh: -1 }, "monthlyConsumptionKwh"],
    [{ monthlyConsumptionKwh: undefined }, "monthlyConsumptionKwh"],
    [{ monthlyConsumptionKwh: 399.999 }, "monthlyConsumptionKwh"],
    [{ downPayment: -5 }, "downPayment"],
    [{ downPayment: 10.555 }, "downPayment"],
    [{ email: "nope" }, "email"],
    [{ address: "x" }, "address"],
    [{ fullName: "  " }, "fullName"],
  ])("rejects %o with an error on %s", (override, field) => {
    const result = quoteInputSchema.safeParse({ ...valid, ...override });

    expect(result.success).toBe(false);
    expect(fieldErrors(result.error!)).toHaveProperty(field);
  });

  it("rejects downPayment equal to system price", () => {
    const result = quoteInputSchema.safeParse({ ...valid, downPayment: 7200 });

    expect(result.success).toBe(false);
    expect(fieldErrors(result.error!).downPayment).toEqual([
      "Down payment must be less than the system price",
    ]);
  });

  it.each([Infinity, -Infinity])("explains that %d is out of range", (value) => {
    const result = quoteInputSchema.safeParse({ ...valid, monthlyConsumptionKwh: value });

    expect(fieldErrors(result.error!).monthlyConsumptionKwh).toEqual(["Number is out of range"]);
  });

  it("accepts downPayment just below system price", () => {
    expect(quoteInputSchema.safeParse({ ...valid, downPayment: 7199.99 }).success).toBe(true);
  });
});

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

  it("accepts an 8 character password", () => {
    expect(registerSchema.safeParse({ ...user, password: "12345678" }).success).toBe(true);
  });
});
