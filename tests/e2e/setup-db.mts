/**
 * Gives the E2E run a clean, seeded database of its own (DATABASE_URL is set by
 * playwright.config.ts to greenquote_e2e), so tests neither depend on nor pollute dev data.
 */
import { sql } from "drizzle-orm";
import { seed } from "../../scripts/seed.mjs";
import { db, pool } from "../../src/lib/db/client";
import { prepareDatabase } from "../setup/prepare-database";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

try {
  await prepareDatabase(url);
  await db.execute(sql`truncate table quotes, users restart identity cascade`);
  // The tests sign in with these accounts.
  await seed(db, {
    adminEmail: "admin@test.com",
    adminPassword: "admin12345",
    demoPassword: "demo12345",
  });
  console.log(`E2E database ready: ${new URL(url).pathname.slice(1)}`);
} finally {
  await pool.end();
}
