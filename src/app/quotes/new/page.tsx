import type { Metadata } from "next";
import { requirePageUser } from "@/features/auth/session";
import { QuoteForm } from "./quote-form";

export const metadata: Metadata = { title: "New quote" };

export default async function NewQuotePage() {
  const user = await requirePageUser("/quotes/new");

  return (
    <div className="card space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Get a pre-qualification quote</h1>
        <p className="text-slate-600">
          Prices are in euro. All fields except down payment are required.
        </p>
      </div>
      <QuoteForm defaultFullName={user.name} defaultEmail={user.email} />
    </div>
  );
}
