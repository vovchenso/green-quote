import { beforeEach, describe, expect, it } from "vitest";
import { GET as downloadPdf } from "@/app/api/quotes/[id]/pdf/route";
import { POST as createQuoteRoute } from "@/app/api/quotes/route";
import type { SessionUser } from "@/features/auth/current-user";
import type { Quote } from "@/features/quotes/types";
import { createTestUser, resetDb } from "./setup/db";
import { signInAs } from "./setup/session-mock";

const valid = {
  fullName: "Ann Lee",
  email: "ann@example.com",
  address: "1 Solar Street, Dublin",
  monthlyConsumptionKwh: 450,
  systemSizeKw: 6,
};

const download = (id: string) =>
  downloadPdf(new Request(`http://localhost/api/quotes/${id}/pdf`), {
    params: Promise.resolve({ id }),
  });

let alice: SessionUser;
let quote: Quote;

beforeEach(async () => {
  await resetDb();
  alice = await createTestUser({ fullName: "Alice Smith", email: "alice@test.com" });
  signInAs(alice);
  const response = await createQuoteRoute(
    new Request("http://localhost/api/quotes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(valid),
    }),
    {},
  );
  quote = await response.json();
});

describe("GET /api/quotes/:id/pdf", () => {
  it("returns the owner's quote as a downloadable PDF", async () => {
    const response = await download(quote.id);
    const bytes = Buffer.from(await response.arrayBuffer());

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toMatch(
      /^attachment; filename="greenquote-quote-\d{4}-\d{2}-\d{2}-[0-9a-f]{8}\.pdf"$/,
    );
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
  });

  it("lets an admin download anyone's quote", async () => {
    signInAs(await createTestUser({ role: "admin" }));

    expect((await download(quote.id)).status).toBe(200);
  });

  it("returns 404 to other users", async () => {
    signInAs(await createTestUser());

    const response = await download(quote.id);

    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe("not_found");
  });

  it("returns 401 when signed out", async () => {
    signInAs(null);

    expect((await download(quote.id)).status).toBe(401);
  });
});
