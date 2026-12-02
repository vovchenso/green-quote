import { requireUser } from "@/features/auth/session";
import { json, parseJson, withLogging } from "@/lib/http";
import { createQuote, listQuotes } from "@/features/quotes/service";
import { quoteInputSchema } from "@/features/quotes/schema";

export const POST = withLogging(async (req) => {
  const user = await requireUser();
  const input = await parseJson(req, quoteInputSchema);
  return json(await createQuote(user, input), 201);
});

export const GET = withLogging(async (req) => {
  const user = await requireUser();
  const params = new URL(req.url).searchParams;
  const scope = params.get("scope") === "all" ? "all" : "mine";
  const quotes = await listQuotes(user, { scope, q: params.get("q") ?? undefined });
  return json({ quotes });
});
