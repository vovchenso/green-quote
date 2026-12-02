import type { QuoteRow } from "@/lib/db/schema";
import type { Quote } from "./types";

export function toQuote(row: QuoteRow): Quote {
  return {
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    currency: "EUR",
    input: {
      fullName: row.fullName,
      email: row.email,
      address: row.address,
      monthlyConsumptionKwh: row.monthlyConsumptionKwh,
      systemSizeKw: row.systemSizeKw,
      downPayment: row.downPayment,
    },
    result: {
      systemPrice: row.systemPrice,
      principal: row.principal,
      riskBand: row.riskBand,
      offers: row.offers,
    },
  };
}
