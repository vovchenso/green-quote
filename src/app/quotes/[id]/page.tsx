import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { QuoteResult } from "@/features/quotes/components/quote-result";
import { requirePageUser } from "@/features/auth/session";
import { NotFoundError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { getQuote } from "@/features/quotes/service";
import type { Quote } from "@/features/quotes/types";

export const metadata: Metadata = { title: "Quote" };

export default async function QuotePage({ params }: PageProps<"/quotes/[id]">) {
  const { id } = await params;
  const user = await requirePageUser(`/quotes/${encodeURIComponent(id)}`);
  const quote = await findQuote(user, id);
  // Admins can open anyone's quote from the admin list; word the page for whoever is viewing.
  const isOwnQuote = quote.owner.email === user.email;

  return (
    <div className="card space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">
            {isOwnQuote ? "Your pre-qualification" : `Pre-qualification for ${quote.owner.name}`}
          </h1>
          <p className="text-slate-600">Requested on {formatDate(quote.createdAt)}</p>
        </div>
        {/* A plain link: the PDF comes from an API route, not a page. */}
        <a href={`/api/quotes/${quote.id}/pdf`} download className="btn-outline">
          Download PDF
        </a>
      </div>
      <QuoteResult quote={quote} />
      {isOwnQuote ? (
        <Link href="/quotes" className="link">
          Back to my quotes
        </Link>
      ) : (
        <Link href="/admin/quotes" className="link">
          Back to all quotes
        </Link>
      )}
    </div>
  );
}

async function findQuote(...args: Parameters<typeof getQuote>): Promise<Quote> {
  try {
    return await getQuote(...args);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
}
