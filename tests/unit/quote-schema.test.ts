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

  // The 6 kW system costs €7,200, so at most €6,700 can go down and €500 stays financed.
  it("accepts a down payment that leaves the minimum amount to finance", () => {
    expect(quoteInputSchema.safeParse({ ...valid, downPayment: 6700 }).success).toBe(true);
  });

  it("rejects a down payment that leaves less than the minimum to finance", () => {
    const result = quoteInputSchema.safeParse({ ...valid, downPayment: 6700.01 });

    expect(fieldErrors(result.error!).downPayment).toEqual(["Leave at least €500 to finance"]);
  });

  it("rejects a system that costs less than the minimum amount to finance", () => {
    const result = quoteInputSchema.safeParse({ ...valid, systemSizeKw: 0.41 });

    expect(fieldErrors(result.error!).systemSizeKw).toEqual(["System price must be at least €500"]);
  });

  it("accepts the smallest system that costs at least the minimum", () => {
    expect(quoteInputSchema.safeParse({ ...valid, systemSizeKw: 0.42 }).success).toBe(true);
  });

  // Values within floating-point noise of a cent used to pass and then fail pricing with a 500.
  it.each([
    [{ downPayment: 6699.999999999999 }, "downPayment"],
    [{ systemSizeKw: 1e-12 }, "systemSizeKw"],
    [{ monthlyConsumptionKwh: 450.000000000001 }, "monthlyConsumptionKwh"],
  ])("rejects %o as having more than 2 decimals", (override, field) => {
    const result = quoteInputSchema.safeParse({ ...valid, ...override });

    expect(fieldErrors(result.error!)[field]).toContain("Use at most 2 decimal places");
  });

  it.each([1.1, 4.35, 8.29, 9.07, 99.99])(
    "accepts %d, whose binary value is not exact, as 2 decimals",
    (systemSizeKw) => {
      expect(quoteInputSchema.safeParse({ ...valid, systemSizeKw }).success).toBe(true);
    },
  );
});
