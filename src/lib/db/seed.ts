import "server-only";
import { eq } from "drizzle-orm";
import { hashPassword } from "@/features/auth/password";
import { priceQuote, type PricingInput } from "@/features/quotes/pricing";
import type { Database } from "./client";
import { quotes, users } from "./schema";

export interface SeedOptions {
  adminEmail: string;
  adminPassword: string;
  demoPassword: string;
}

const DEMO_EMAIL = "demo@test.com";
const DEMO_NAME = "Demo User";
const DEMO_QUOTES: PricingInput[] = [
  { monthlyConsumptionKwh: 450, systemSizeKw: 5, downPayment: 0 },
  { monthlyConsumptionKwh: 300, systemSizeKw: 8, downPayment: 2000 },
];

/** Idempotent: safe to run on every container start. */
export async function seed(database: Database, options: SeedOptions): Promise<void> {
  await upsertUser(database, {
    email: options.adminEmail.toLowerCase(),
    fullName: "Admin",
    password: options.adminPassword,
    role: "admin",
  });
  const demoUserId = await upsertUser(database, {
    email: DEMO_EMAIL,
    fullName: DEMO_NAME,
    password: options.demoPassword,
    role: "user",
  });

  const existingQuotes = await database.$count(quotes, eq(quotes.userId, demoUserId));
  if (existingQuotes > 0) return;

  await database.insert(quotes).values(
    DEMO_QUOTES.map((input) => {
      const result = priceQuote(input);
      return {
        userId: demoUserId,
        fullName: DEMO_NAME,
        email: DEMO_EMAIL,
        address: "1 Demo Street, Dublin",
        ...input,
        systemPrice: result.systemPrice,
        principal: result.principal,
        riskBand: result.riskBand,
        offers: result.offers,
      };
    }),
  );
}

async function upsertUser(
  database: Database,
  user: { email: string; fullName: string; password: string; role: "user" | "admin" },
): Promise<string> {
  const passwordHash = await hashPassword(user.password);
  const [row] = await database
    .insert(users)
    .values({ email: user.email, fullName: user.fullName, passwordHash, role: user.role })
    .onConflictDoUpdate({ target: users.email, set: { passwordHash, role: user.role } })
    .returning({ id: users.id });
  return row.id;
}
