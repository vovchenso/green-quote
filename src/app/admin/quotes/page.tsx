import type { Metadata } from "next";
import { QuotesTable } from "@/features/quotes/components/quotes-table";
import { requirePageAdmin } from "@/features/auth/session";
import { listQuotes } from "@/features/quotes/service";

export const metadata: Metadata = { title: "All quotes" };

export default async function AdminQuotesPage({ searchParams }: PageProps<"/admin/quotes">) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q : "";
  const user = await requirePageAdmin(
    query ? `/admin/quotes?${new URLSearchParams({ q: query })}` : "/admin/quotes",
  );
  const quotes = await listQuotes(user, { scope: "all", q: query });

  return (
    <div className="card space-y-4">
      <h1 className="text-2xl font-semibold">All quotes</h1>
      <search>
        <form className="flex flex-wrap items-end gap-2">
          <div className="grow space-y-1">
            <label htmlFor="q" className="block font-medium">
              Filter by user name or email
            </label>
            <input id="q" name="q" type="search" defaultValue={query} className="input" />
          </div>
          <button type="submit" className="btn">
            Filter
          </button>
        </form>
      </search>
      <p className="text-sm text-slate-600" aria-live="polite">
        {quotes.length} {quotes.length === 1 ? "quote" : "quotes"}
        {query && ` matching “${query}”`}
      </p>
      <QuotesTable quotes={quotes} showOwner />
    </div>
  );
}
