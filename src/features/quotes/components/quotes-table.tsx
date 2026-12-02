import Link from "next/link";
import { formatDate, formatEur } from "@/lib/format";
import type { QuoteSummary } from "@/features/quotes/types";

interface QuotesTableProps {
  quotes: QuoteSummary[];
  showOwner: boolean;
}

export function QuotesTable({ quotes, showOwner }: QuotesTableProps) {
  if (quotes.length === 0) {
    return showOwner ? (
      <p>No quotes found.</p>
    ) : (
      <p>
        No quotes yet.{" "}
        <Link href="/quotes/new" className="link">
          Request your first quote
        </Link>
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">Date</th>
            {showOwner && <th scope="col">Owner</th>}
            <th scope="col" className="text-right">
              System size
            </th>
            <th scope="col" className="text-right">
              Price
            </th>
            <th scope="col">Band</th>
            <th scope="col">
              <span className="sr-only">Details</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {quotes.map((quote) => (
            <tr key={quote.id}>
              <td>{formatDate(quote.createdAt)}</td>
              {showOwner && (
                <td>
                  {quote.owner.name}
                  <span className="block text-slate-600">{quote.owner.email}</span>
                </td>
              )}
              <td className="text-right">{quote.systemSizeKw} kW</td>
              <td className="text-right">{formatEur(quote.systemPrice)}</td>
              <td>{quote.riskBand}</td>
              <td>
                <Link
                  href={`/quotes/${quote.id}`}
                  className="link"
                  aria-label={`View quote from ${formatDate(quote.createdAt)}`}
                >
                  View
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
