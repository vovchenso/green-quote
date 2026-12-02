const LOCALE = "en-IE";

const eur = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "EUR" });
const percent = new Intl.NumberFormat(LOCALE, { style: "percent", maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat(LOCALE, { dateStyle: "medium", timeZone: "UTC" });

export function formatEur(amount: number): string {
  return eur.format(amount);
}

export function formatApr(apr: number): string {
  return percent.format(apr);
}

export function formatDate(iso: string): string {
  return date.format(new Date(iso));
}
