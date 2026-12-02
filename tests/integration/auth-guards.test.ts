import { beforeEach, describe, expect, it } from "vitest";
import { requirePageAdmin, requirePageUser } from "@/features/auth/session";
import { createTestUser, resetDb } from "./setup/db";
import { signInAs } from "./setup/session-mock";

// next/navigation's redirect() throws an error whose digest holds the target URL.
const digestOf = async (promise: Promise<unknown>) =>
  promise.then(
    () => "resolved",
    (error: { digest?: string }) => error.digest ?? "no digest",
  );

describe("page guards", () => {
  beforeEach(resetDb);

  it("sends signed-out visitors to sign-in with a return path", async () => {
    const digest = await digestOf(requirePageUser("/quotes/123?x=1"));

    expect(digest).toContain(`/login?callbackUrl=${encodeURIComponent("/quotes/123?x=1")}`);
  });

  it("returns the admin", async () => {
    const admin = await createTestUser({ role: "admin" });
    signInAs(admin);

    expect(await requirePageAdmin("/admin/quotes")).toEqual(admin);
  });
});
