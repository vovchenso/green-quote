import type { Quote } from "../types";

/** e.g. greenquote-quote-2026-12-02-32d8b606.pdf; the short id keeps same-day quotes apart. */
export function quotePdfFilename(quote: Pick<Quote, "id" | "createdAt">): string {
  return `greenquote-quote-${quote.createdAt.slice(0, 10)}-${quote.id.slice(0, 8)}.pdf`;
}
