import { formatApr, formatEur } from "@/lib/format";
import type { Quote } from "@/features/quotes/types";

export function QuoteResult({ quote }: { quote: Quote }) {
  const { input, result } = quote;
  const apr = result.offers[0]?.apr;

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Stat label="System price" value={formatEur(result.systemPrice)} />
        <Stat
          label="Risk band"
          value={`${result.riskBand}${apr ? ` (APR ${formatApr(apr)})` : ""}`}
        />
        <Stat label="Down payment" value={formatEur(input.downPayment)} />
        <Stat label="Amount financed" value={formatEur(result.principal)} />
      </dl>

      <div className="overflow-x-auto">
        <table className="table">
          <caption className="mb-2 text-left text-lg font-semibold">Financing offers</caption>
          <thead>
            <tr>
              <th scope="col">Term</th>
              <th scope="col">APR</th>
              <th scope="col" className="text-right">
                Monthly payment
              </th>
            </tr>
          </thead>
          <tbody>
            {result.offers.map((offer) => (
              <tr key={offer.termYears}>
                <th scope="row" className="font-normal">
                  {offer.termYears} years
                </th>
                <td>{formatApr(offer.apr)}</td>
                <td className="text-right font-medium">{formatEur(offer.monthlyPayment)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section aria-labelledby="request-heading" className="text-sm text-slate-700">
        <h2 id="request-heading" className="mb-2 text-lg font-semibold text-slate-900">
          Request details
        </h2>
        <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
          <dt>Name</dt>
          <dd>{input.fullName}</dd>
          <dt>Email</dt>
          <dd>{input.email}</dd>
          <dt>Address</dt>
          <dd>{input.address}</dd>
          <dt>Monthly consumption</dt>
          <dd>{input.monthlyConsumptionKwh} kWh</dd>
          <dt>System size</dt>
          <dd>{input.systemSizeKw} kW</dd>
        </dl>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-slate-200 p-4">
      <dt className="text-sm text-slate-600">{label}</dt>
      <dd className="text-xl font-semibold">{value}</dd>
    </div>
  );
}
