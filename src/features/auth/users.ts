import "server-only";
import { eq } from "drizzle-orm";
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from "@/features/auth/password";
import { db } from "@/lib/db/client";
import { users, type UserRow } from "@/lib/db/schema";
import { ConflictError } from "@/lib/errors";
import type { RegisterInput } from "@/features/auth/schema";

export interface PublicUser {
  id: string;
  email: string;
  fullName: string;
  role: "user" | "admin";
}

const UNIQUE_VIOLATION = "23505";

/** Registers a regular user. The role is never taken from input. */
export async function createUser(input: RegisterInput): Promise<PublicUser> {
  try {
    const [row] = await db
      .insert(users)
      .values({
        email: normalizeEmail(input.email),
        fullName: input.fullName,
        passwordHash: await hashPassword(input.password),
        role: "user",
      })
      .returning();
    return toPublicUser(row);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictError("An account with this email already exists");
    }
    throw error;
  }
}

/** Returns the user for a correct email/password pair, otherwise null (no hint which part was wrong). */
export async function verifyCredentials(
  email: string,
  password: string,
): Promise<PublicUser | null> {
  const [row] = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizeEmail(email)));
  const matches = await verifyPassword(password, row?.passwordHash ?? DUMMY_PASSWORD_HASH);
  return row && matches ? toPublicUser(row) : null;
}

export async function findUserById(id: string): Promise<PublicUser | null> {
  const [row] = await db.select().from(users).where(eq(users.id, id));
  return row ? toPublicUser(row) : null;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function toPublicUser({ id, email, fullName, role }: UserRow): PublicUser {
  return { id, email, fullName, role };
}

function isUniqueViolation(error: unknown): boolean {
  // Drizzle wraps driver errors; the pg error is the cause.
  const candidates = [error, (error as { cause?: unknown })?.cause];
  return candidates.some(
    (candidate) => (candidate as { code?: string } | undefined)?.code === UNIQUE_VIOLATION,
  );
}
