import { requireUser } from "@/features/auth/session";
import { quotePdfFilename } from "@/features/quotes/pdf/filename";
import { renderQuotePdf } from "@/features/quotes/pdf/render";
import { getQuote } from "@/features/quotes/service";
import { withLogging } from "@/lib/http";

/** Same access rules as GET /api/quotes/:id: owner or admin, otherwise 404. */
export const GET = withLogging(async (_req, { params }: RouteContext<"/api/quotes/[id]/pdf">) => {
  const user = await requireUser();
  const { id } = await params;
  const quote = await getQuote(user, id);
  const pdf = await renderQuotePdf(quote);

  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${quotePdfFilename(quote)}"`,
      "cache-control": "private, no-store",
    },
  });
});
