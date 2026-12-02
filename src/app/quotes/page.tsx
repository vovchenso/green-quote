import type { Metadata } from "next";
import Link from "next/link";
import { QuotesTable } from "@/features/quotes/components/quotes-table";
import { requirePageUser } from "@/features/auth/session";
import { listQuotes } from "@/features/quotes/service";

export const metadata: Metadata = { title: "My quotes" };

export default async function MyQuotesPage() {
  const user = await requirePageUser("/quotes");
  const quotes = await listQuotes(user);

  return (
    <div className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">My quotes</h1>
        <Link href="/quotes/new" className="btn">
          New quote
        </Link>
      </div>
      <QuotesTable quotes={quotes} showOwner={false} />
    </div>
  );
}
