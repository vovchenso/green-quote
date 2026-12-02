import { sql } from "drizzle-orm";
import type { SessionUser } from "@/features/auth/current-user";
import { hashPassword } from "@/features/auth/password";
import { db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";

export async function resetDb(): Promise<void> {
  await db.execute(sql`truncate table quotes, users restart identity cascade`);
}

let counter = 0;

export async function createTestUser(
  overrides: Partial<{ email: string; fullName: string; role: "user" | "admin" }> = {},
): Promise<SessionUser> {
  counter += 1;
  const [row] = await db
    .insert(users)
    .values({
      email: overrides.email ?? `user${counter}@test.com`,
      fullName: overrides.fullName ?? `Test User ${counter}`,
      role: overrides.role ?? "user",
      passwordHash: await hashPassword("password123"),
    })
    .returning();
  return { id: row.id, email: row.email, name: row.fullName, role: row.role };
}
