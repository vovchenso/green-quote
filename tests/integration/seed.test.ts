import { asc, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword, verifyPassword } from "@/features/auth/password";
import { db } from "@/lib/db/client";
import { quotes, users } from "@/lib/db/schema";
// TypeScript imports a .mts file by its output extension, .mjs.
import { seed } from "../../scripts/seed.mjs";
import { createTestUser, resetDb } from "./setup/db";

const options = {
  adminEmail: "admin@test.com",
  adminPassword: "admin12345",
  demoPassword: "demo12345",
};

describe("seed", () => {
  beforeEach(resetDb);
  afterEach(() => vi.restoreAllMocks());

  it("seeds one admin and a demo user with two quotes", async () => {
    await seed(db, options);

    const seededUsers = await db.select().from(users).orderBy(asc(users.email));
    expect(seededUsers.map(({ email, role }) => ({ email, role }))).toEqual([
      { email: "admin@test.com", role: "admin" },
      { email: "demo@test.com", role: "user" },
    ]);

    const seededQuotes = await db.select().from(quotes).orderBy(asc(quotes.riskBand));
    expect(seededQuotes.map((quote) => quote.riskBand)).toEqual(["A", "B"]);
  });

  it("is idempotent", async () => {
    await seed(db, options);
    await seed(db, options);

    expect(await db.$count(users)).toBe(2);
    expect(await db.$count(quotes)).toBe(2);
  });

  it("stores a verifiable password hash", async () => {
    await seed(db, options);

    const [admin] = await db.select().from(users).where(eq(users.email, "admin@test.com"));
    expect(await verifyPassword("admin12345", admin.passwordHash)).toBe(true);
  });

  it("keeps a password that was changed after the first seed", async () => {
    await seed(db, options);
    await db
      .update(users)
      .set({ passwordHash: await hashPassword("rotated-password") })
      .where(eq(users.email, "admin@test.com"));

    await seed(db, options);

    const [admin] = await db.select().from(users).where(eq(users.email, "admin@test.com"));
    expect(await verifyPassword("rotated-password", admin.passwordHash)).toBe(true);
  });

  it("warns, and changes nothing, when ADMIN_EMAIL belongs to a regular user", async () => {
    await createTestUser({ email: "admin@test.com", role: "user" });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await seed(db, options);

    const [user] = await db.select().from(users).where(eq(users.email, "admin@test.com"));
    expect(user.role).toBe("user");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("admin@test.com"));
  });
});
