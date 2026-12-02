import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { QuoteResult } from "@/components/quote-result";
import { requirePageUser } from "@/lib/auth/session";
import { NotFoundError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { getQuote } from "@/lib/quotes/service";
import type { Quote } from "@/lib/quotes/types";

export const metadata: Metadata = { title: "Quote" };

export default async function QuotePage({ params }: PageProps<"/quotes/[id]">) {
  const user = await requirePageUser();
  const { id } = await params;
  const quote = await findQuote(user, id);

  return (
    <div className="card space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Your pre-qualification</h1>
        <p className="text-slate-600">Requested on {formatDate(quote.createdAt)}</p>
      </div>
      <QuoteResult quote={quote} />
      <Link href="/quotes" className="link">
        Back to my quotes
      </Link>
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
