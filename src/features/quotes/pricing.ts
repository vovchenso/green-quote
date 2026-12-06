/**
 * Pricing model for solar pre-qualification quotes.
 * Pure functions only: no I/O, so the rules are easy to test and reuse on client and server.
 * All money values are EUR, rounded to cents.
 */

export type RiskBand = "A" | "B" | "C";

export const PRICE_PER_KW = 1200;
export const TERMS_YEARS = [5, 10, 15] as const;
/** Smallest amount we finance; below it the monthly payments round to cents or zero. */
export const MIN_PRINCIPAL = 500;
export const APR_BY_BAND: Record<RiskBand, number> = { A: 0.069, B: 0.089, C: 0.119 };

export interface Offer {
  termYears: number;
  apr: number;
  principalUsed: number;
  monthlyPayment: number;
}

export interface PricingInput {
  monthlyConsumptionKwh: number;
  systemSizeKw: number;
  downPayment: number;
}

export interface PricingResult {
  systemPrice: number;
  principal: number;
  riskBand: RiskBand;
  offers: Offer[];
}

export function roundToCents(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calculateSystemPrice(systemSizeKw: number): number {
  return roundToCents(systemSizeKw * PRICE_PER_KW);
}

export function determineRiskBand(monthlyConsumptionKwh: number, systemSizeKw: number): RiskBand {
  if (monthlyConsumptionKwh >= 400 && systemSizeKw <= 6) return "A";
  if (monthlyConsumptionKwh >= 250) return "B";
  return "C";
}

/** Standard amortization: M = P·r / (1 − (1 + r)^−n), with monthly rate r and n monthly payments. */
export function calculateMonthlyPayment(principal: number, apr: number, termYears: number): number {
  const monthlyRate = apr / 12;
  const payments = termYears * 12;
  return roundToCents((principal * monthlyRate) / (1 - (1 + monthlyRate) ** -payments));
}

export function priceQuote({
  monthlyConsumptionKwh,
  systemSizeKw,
  downPayment,
}: PricingInput): PricingResult {
  const systemPrice = calculateSystemPrice(systemSizeKw);
  const principal = roundToCents(systemPrice - downPayment);
  if (principal < MIN_PRINCIPAL) {
    throw new RangeError(`Amount financed must be at least ${MIN_PRINCIPAL}`);
  }

  const riskBand = determineRiskBand(monthlyConsumptionKwh, systemSizeKw);
  const apr = APR_BY_BAND[riskBand];
  const offers = TERMS_YEARS.map((termYears) => ({
    termYears,
    apr,
    principalUsed: principal,
    monthlyPayment: calculateMonthlyPayment(principal, apr, termYears),
  }));

  return { systemPrice, principal, riskBand, offers };
}
