import type { Offer, RiskBand } from "@/features/quotes/pricing";

/** Normalized API representation of a stored quote. Money is EUR. */
export interface Quote {
  id: string;
  createdAt: string;
  currency: "EUR";
  input: {
    fullName: string;
    email: string;
    address: string;
    monthlyConsumptionKwh: number;
    systemSizeKw: number;
    downPayment: number;
  };
  result: {
    systemPrice: number;
    principal: number;
    riskBand: RiskBand;
    offers: Offer[];
  };
  /** The account that created the quote (input.fullName/email are what was typed on the form). */
  owner: QuoteOwner;
}

export interface QuoteOwner {
  name: string;
  email: string;
}

/** Row in the "My quotes" and admin tables. Owner is the account that created the quote. */
export interface QuoteSummary {
  id: string;
  createdAt: string;
  systemSizeKw: number;
  systemPrice: number;
  riskBand: RiskBand;
  owner: QuoteOwner;
}

export interface ListQuotesOptions {
  scope?: "mine" | "all";
  q?: string;
}
