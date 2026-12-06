import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { verifyPassword } from "@/features/auth/password";
import { db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { ConflictError } from "@/lib/errors";
import { createUser, verifyCredentials } from "@/features/auth/users";
import { resetDb } from "./setup/db";

// Spy on the real implementation, to check that unknown emails still pay for a bcrypt compare.
vi.mock("@/features/auth/password", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/auth/password")>();
  return { ...actual, verifyPassword: vi.fn<typeof actual.verifyPassword>(actual.verifyPassword) };
});

const ann = { fullName: "Ann Lee", email: "Ann@Example.com", password: "correct-horse" };

describe("users service", () => {
  beforeEach(resetDb);

  it("createUser stores a hashed password and role user", async () => {
    const created = await createUser(ann);

    const [row] = await db.select().from(users).where(eq(users.id, created.id));
    expect(row.passwordHash).not.toBe(ann.password);
    expect(row.role).toBe("user");
    expect(created).toEqual({
      id: row.id,
      email: "ann@example.com",
      fullName: "Ann Lee",
      role: "user",
    });
  });

  it("verifyCredentials accepts the right password regardless of email case", async () => {
    const created = await createUser(ann);

    const verified = await verifyCredentials("  ann@EXAMPLE.com ", ann.password);

    expect(verified?.id).toBe(created.id);
  });

  it("verifyCredentials returns null for wrong password and unknown email", async () => {
    await createUser(ann);

    expect(await verifyCredentials("ann@example.com", "wrong-password")).toBeNull();
    expect(await verifyCredentials("nobody@example.com", ann.password)).toBeNull();
  });

  it("createUser rejects duplicate email ignoring case", async () => {
    await createUser(ann);

    await expect(createUser({ ...ann, email: "ANN@example.com" })).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  // Otherwise the faster response for unknown emails reveals which accounts exist.
  it("verifyCredentials compares a password hash even when the email is unknown", async () => {
    vi.mocked(verifyPassword).mockClear();

    expect(await verifyCredentials("nobody@example.com", "correct-horse")).toBeNull();
    expect(verifyPassword).toHaveBeenCalledTimes(1);
  });
});
