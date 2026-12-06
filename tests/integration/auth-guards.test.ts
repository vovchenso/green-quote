import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { requirePageAdmin, requirePageUser } from "@/features/auth/session";
import { createTestUser, resetDb } from "./setup/db";
import { signInAs } from "./setup/session-mock";

// next/navigation's redirect() and forbidden() throw errors whose digest says what to render.
const digestOf = async (promise: Promise<unknown>) =>
  promise.then(
    () => "resolved",
    (error: { digest?: string }) => error.digest ?? "no digest",
  );

describe("page guards", () => {
  beforeEach(resetDb);
  afterEach(() => vi.unstubAllEnvs());

  it("sends signed-out visitors to sign-in with a return path", async () => {
    const digest = await digestOf(requirePageUser("/quotes/123?x=1"));

    expect(digest).toContain(`/login?callbackUrl=${encodeURIComponent("/quotes/123?x=1")}`);
  });

  it("returns the admin", async () => {
    const admin = await createTestUser({ role: "admin" });
    signInAs(admin);

    expect(await requirePageAdmin("/admin/quotes")).toEqual(admin);
  });

  it("renders the 403 page for a signed-in regular user", async () => {
    // Next.js sets this at build time from experimental.authInterrupts in next.config.ts.
    vi.stubEnv("__NEXT_EXPERIMENTAL_AUTH_INTERRUPTS", "true");
    signInAs(await createTestUser({ role: "user" }));

    expect(await digestOf(requirePageAdmin("/admin/quotes"))).toBe("NEXT_HTTP_ERROR_FALLBACK;403");
  });
});
