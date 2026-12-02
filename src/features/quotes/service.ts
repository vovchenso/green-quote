import "server-only";
import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { SessionUser } from "@/features/auth/current-user";
import { db } from "@/lib/db/client";
import { quotes, users } from "@/lib/db/schema";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { priceQuote } from "@/features/quotes/pricing";
import type { QuoteInput } from "@/features/quotes/schema";
import { toQuote } from "./mapper";
import type { ListQuotesOptions, Quote, QuoteSummary } from "./types";

/**
 * The only module that reads or writes quotes. Every function takes the viewer
 * so ownership rules are enforced here, for both API routes and pages.
 */

export async function createQuote(viewer: SessionUser, input: QuoteInput): Promise<Quote> {
  const result = priceQuote(input);
  const [row] = await db
    .insert(quotes)
    .values({ ...input, ...result, userId: viewer.id })
    .returning();

  logger.info({ quoteId: row.id, userId: viewer.id, riskBand: row.riskBand }, "quote.created");
  return toQuote(row, { name: viewer.name, email: viewer.email });
}

/** Owners and admins can read a quote; for anyone else it does not exist. */
export async function getQuote(viewer: SessionUser, id: string): Promise<Quote> {
  if (!z.uuid().safeParse(id).success) throw new NotFoundError();

  const ownership = viewer.role === "admin" ? undefined : eq(quotes.userId, viewer.id);
  const [found] = await db
    .select({ quote: quotes, ownerName: users.fullName, ownerEmail: users.email })
    .from(quotes)
    .innerJoin(users, eq(quotes.userId, users.id))
    .where(and(eq(quotes.id, id), ownership));
  if (!found) throw new NotFoundError();
  return toQuote(found.quote, { name: found.ownerName, email: found.ownerEmail });
}

export async function listQuotes(
  viewer: SessionUser,
  { scope = "mine", q }: ListQuotesOptions = {},
): Promise<QuoteSummary[]> {
  if (scope === "all" && viewer.role !== "admin") throw new ForbiddenError();

  const filter = scope === "all" ? ownerMatches(q) : eq(quotes.userId, viewer.id);
  const rows = await db
    .select({
      id: quotes.id,
      createdAt: quotes.createdAt,
      systemSizeKw: quotes.systemSizeKw,
      systemPrice: quotes.systemPrice,
      riskBand: quotes.riskBand,
      ownerName: users.fullName,
      ownerEmail: users.email,
    })
    .from(quotes)
    .innerJoin(users, eq(quotes.userId, users.id))
    .where(filter)
    .orderBy(desc(quotes.createdAt));

  return rows.map(({ ownerName, ownerEmail, createdAt, ...quote }) => ({
    ...quote,
    createdAt: createdAt.toISOString(),
    owner: { name: ownerName, email: ownerEmail },
  }));
}

/** Case-insensitive substring match on the owner's name or email; LIKE wildcards in q match literally. */
function ownerMatches(q: string | undefined): SQL | undefined {
  const term = q?.trim();
  if (!term) return undefined;

  const pattern = `%${term.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
  return or(ilike(users.fullName, pattern), ilike(users.email, pattern));
}
