import { describe, expect, it } from "vitest";
import { fieldErrors } from "@/lib/validation";
import { quoteInputSchema } from "@/features/quotes/schema";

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

  // Postgres can't store NUL in text columns, so it must be a 400, not a 500 from the insert.
  it.each(["fullName", "address"])("rejects a NUL character in %s", (field) => {
    const result = quoteInputSchema.safeParse({ ...valid, [field]: "1 Solar\u0000 Street" });

    expect(fieldErrors(result.error!)[field]).toEqual(["Remove invalid characters"]);
  });

  it("accepts downPayment just below system price", () => {
    expect(quoteInputSchema.safeParse({ ...valid, downPayment: 7199.99 }).success).toBe(true);
  });
});
