import { describe, expect, it } from "vitest";
import type { QuoteRow } from "@/lib/db/schema";
import { toQuote } from "@/features/quotes/mapper";

const offers = [
  { termYears: 5, apr: 0.069, principalUsed: 7200, monthlyPayment: 142.23 },
  { termYears: 10, apr: 0.069, principalUsed: 7200, monthlyPayment: 83.23 },
  { termYears: 15, apr: 0.069, principalUsed: 7200, monthlyPayment: 64.31 },
];

const row: QuoteRow = {
  id: "8f9c1a52-1d7e-4c38-9a53-2f5c7b0e1a11",
  userId: "0b4f6a7e-3c2d-4e1f-8a9b-7c6d5e4f3a21",
  fullName: "Ann Lee",
  email: "ann@example.com",
  address: "1 Solar Street, Dublin",
  monthlyConsumptionKwh: 450,
  systemSizeKw: 6,
  downPayment: 0,
  systemPrice: 7200,
  principal: 7200,
  riskBand: "A",
  offers,
  createdAt: new Date("2026-12-02T10:00:00Z"),
};

const owner = { name: "Ann Lee", email: "ann@example.com" };

describe("toQuote", () => {
  it("maps a row to the normalized Quote shape", () => {
    expect(toQuote(row, owner)).toEqual({
      id: row.id,
      createdAt: "2026-12-02T10:00:00.000Z",
      currency: "EUR",
      input: {
        fullName: "Ann Lee",
        email: "ann@example.com",
        address: "1 Solar Street, Dublin",
        monthlyConsumptionKwh: 450,
        systemSizeKw: 6,
        downPayment: 0,
      },
      result: { systemPrice: 7200, principal: 7200, riskBand: "A", offers },
      owner,
    });
  });

  it("does not expose the owner id", () => {
    expect(JSON.stringify(toQuote(row, owner))).not.toContain(row.userId);
  });
});
