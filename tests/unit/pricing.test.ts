import { describe, expect, it } from "vitest";
import {
  calculateMonthlyPayment,
  calculateSystemPrice,
  determineRiskBand,
  priceQuote,
} from "@/features/quotes/pricing";

describe("calculateSystemPrice", () => {
  it("multiplies kW by 1200", () => {
    expect(calculateSystemPrice(6)).toBe(7200);
  });

  it("removes floating-point noise", () => {
    // 0.07 * 1200 === 84.00000000000001 in IEEE 754
    expect(calculateSystemPrice(0.07)).toBe(84);
  });
});

describe("determineRiskBand", () => {
  it.each([
    [400, 6, "A"],
    [1000, 3, "A"],
    [400, 6.01, "B"],
    [399, 6, "B"],
    [500, 7, "B"],
    [250, 10, "B"],
    [249, 6, "C"],
    [0, 1, "C"],
  ] as const)("consumption %d kWh, size %d kW → %s", (consumption, size, band) => {
    expect(determineRiskBand(consumption, size)).toBe(band);
  });
});

describe("calculateMonthlyPayment", () => {
  it.each([
    [7200, 0.069, 5, 142.23],
    [7200, 0.069, 10, 83.23],
    [7200, 0.069, 15, 64.31],
    [8400, 0.089, 5, 173.96],
    [3600, 0.119, 15, 42.97],
  ])("principal %d at %d APR over %d years → %d", (principal, apr, years, expected) => {
    expect(calculateMonthlyPayment(principal, apr, years)).toBe(expected);
  });
});

describe("priceQuote", () => {
  it("builds three offers at the band APR", () => {
    const result = priceQuote({ monthlyConsumptionKwh: 450, systemSizeKw: 6, downPayment: 0 });

    expect(result).toEqual({
      systemPrice: 7200,
      principal: 7200,
      riskBand: "A",
      offers: [
        { termYears: 5, apr: 0.069, principalUsed: 7200, monthlyPayment: 142.23 },
        { termYears: 10, apr: 0.069, principalUsed: 7200, monthlyPayment: 83.23 },
        { termYears: 15, apr: 0.069, principalUsed: 7200, monthlyPayment: 64.31 },
      ],
    });
  });

  it("subtracts the down payment from the principal", () => {
    const result = priceQuote({ monthlyConsumptionKwh: 450, systemSizeKw: 6, downPayment: 1200 });

    expect(result.principal).toBe(6000);
    expect(result.offers.map((offer) => offer.monthlyPayment)).toEqual([118.52, 69.36, 53.59]);
  });

  it("rejects a down payment that leaves nothing to finance", () => {
    expect(() =>
      priceQuote({ monthlyConsumptionKwh: 450, systemSizeKw: 6, downPayment: 7200 }),
    ).toThrow(RangeError);
  });

  it("rejects a down payment that leaves less than the minimum to finance", () => {
    expect(() =>
      priceQuote({ monthlyConsumptionKwh: 450, systemSizeKw: 6, downPayment: 7199.99 }),
    ).toThrow(RangeError);
  });
});
