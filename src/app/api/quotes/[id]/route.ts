import { requireUser } from "@/features/auth/session";
import { json, withLogging } from "@/lib/http";
import { getQuote } from "@/features/quotes/service";

export const GET = withLogging(async (_req, { params }: RouteContext<"/api/quotes/[id]">) => {
  const user = await requireUser();
  const { id } = await params;
  return json(await getQuote(user, id));
});
