/**
 * Seeds one admin and a demo user with two quotes. Idempotent: safe to run on every deploy, and it
 * never overwrites existing users, so a changed password survives redeploys.
 * Run with `pnpm db:seed`; the integration tests import `seed` directly.
 */
import { eq } from "drizzle-orm";
import { hashPassword } from "../src/features/auth/password";
import { priceQuote, type PricingInput } from "../src/features/quotes/pricing";
import { db, pool, type Database } from "../src/lib/db/client";
import { quotes, users } from "../src/lib/db/schema";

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

export async function seed(database: Database, options: SeedOptions): Promise<void> {
  await ensureUser(database, {
    email: options.adminEmail.toLowerCase(),
    fullName: "Admin",
    password: options.adminPassword,
    role: "admin",
  });
  const demoUserId = await ensureUser(database, {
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

/** Creates the user if missing; an existing user (and a password changed since) is left alone. */
async function ensureUser(
  database: Database,
  user: { email: string; fullName: string; password: string; role: "user" | "admin" },
): Promise<string> {
  const [existing] = await database
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(eq(users.email, user.email));
  if (existing) {
    if (existing.role !== user.role) {
      console.warn(
        `Seed: ${user.email} already exists as role "${existing.role}", not "${user.role}"; left unchanged`,
      );
    }
    return existing.id;
  }

  const passwordHash = await hashPassword(user.password);
  const [row] = await database
    .insert(users)
    .values({ email: user.email, fullName: user.fullName, passwordHash, role: user.role })
    .returning({ id: users.id });
  return row.id;
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set (see .env.example)`);
  return value;
}

// Only when run as a script, not when imported by the tests.
if (import.meta.main) {
  try {
    await seed(db, {
      adminEmail: required("ADMIN_EMAIL"),
      adminPassword: required("ADMIN_PASSWORD"),
      demoPassword: required("DEMO_PASSWORD"),
    });
    console.log("Seed complete");
  } catch (error) {
    console.error("Seed failed", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
