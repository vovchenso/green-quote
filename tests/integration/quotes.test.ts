import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { GET as getQuoteRoute } from "@/app/api/quotes/[id]/route";
import { GET as listQuotesRoute, POST as createQuoteRoute } from "@/app/api/quotes/route";
import type { SessionUser } from "@/features/auth/current-user";
import { db } from "@/lib/db/client";
import { quotes } from "@/lib/db/schema";
import type { Quote, QuoteSummary } from "@/features/quotes/types";
import { createTestUser, resetDb } from "./setup/db";
import { signInAs } from "./setup/session-mock";

const valid = {
  fullName: "Ann Lee",
  email: "ann@example.com",
  address: "1 Solar Street, Dublin",
  monthlyConsumptionKwh: 450,
  systemSizeKw: 6,
};

const post = (body: unknown) =>
  createQuoteRoute(
    new Request("http://localhost/api/quotes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    {},
  );

const getById = (id: string) =>
  getQuoteRoute(new Request(`http://localhost/api/quotes/${id}`), {
    params: Promise.resolve({ id }),
  });

const list = (query = "") =>
  listQuotesRoute(new Request(`http://localhost/api/quotes${query}`), {});

async function createQuoteAs(user: SessionUser, overrides: object = {}): Promise<Quote> {
  signInAs(user);
  const response = await post({ ...valid, ...overrides });
  expect(response.status).toBe(201);
  return response.json();
}

async function ownerEmails(query: string): Promise<string[]> {
  const body: { quotes: QuoteSummary[] } = await (await list(query)).json();
  return body.quotes.map((quote) => quote.owner.email).toSorted();
}

let alice: SessionUser;
let bob: SessionUser;
let admin: SessionUser;

beforeEach(async () => {
  await resetDb();
  alice = await createTestUser({ fullName: "Alice Smith", email: "alice@test.com" });
  bob = await createTestUser({ fullName: "Bob Jones", email: "bob@test.com" });
  admin = await createTestUser({ fullName: "Admin", email: "admin@test.com", role: "admin" });
});

describe("POST /api/quotes", () => {
  it("creates a quote for the session user", async () => {
    signInAs(alice);

    const response = await post(valid);
    const quote: Quote = await response.json();

    expect(response.status).toBe(201);
    expect(quote.currency).toBe("EUR");
    expect(quote.result.systemPrice).toBe(7200);
    expect(quote.result.riskBand).toBe("A");
    expect(quote.result.offers.map((offer) => offer.monthlyPayment)).toEqual([
      142.23, 83.23, 64.31,
    ]);
    const [row] = await db.select().from(quotes).where(eq(quotes.id, quote.id));
    expect(row.userId).toBe(alice.id);
  });

  it("ignores a userId in the body", async () => {
    const quote = await createQuoteAs(alice, { userId: bob.id });

    const [row] = await db.select().from(quotes).where(eq(quotes.id, quote.id));
    expect(row.userId).toBe(alice.id);
  });

  it("returns 401 when signed out", async () => {
    const response = await post(valid);

    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("unauthorized");
  });

  it("returns 401 when the session's user no longer exists", async () => {
    signInAs({ ...alice, id: "00000000-0000-4000-8000-000000000000" });

    const response = await post(valid);

    expect(response.status).toBe(401);
  });

  it("returns 400 with field errors", async () => {
    signInAs(alice);

    const response = await post({ ...valid, systemSizeKw: "abc" });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("validation_error");
    expect(body.error.fields.systemSizeKw).toBeDefined();
  });

  it.each([
    ["null system size", { systemSizeKw: null }, "systemSizeKw"],
    ["negative consumption", { monthlyConsumptionKwh: -1 }, "monthlyConsumptionKwh"],
    ["negative down payment", { downPayment: -100 }, "downPayment"],
  ])("returns 400 for %s", async (_case, override, field) => {
    signInAs(alice);

    const response = await post({ ...valid, ...override });

    expect(response.status).toBe(400);
    expect((await response.json()).error.fields[field]).toBeDefined();
    expect(await db.$count(quotes)).toBe(0);
  });

  it("returns 400 for a body that is not JSON", async () => {
    signInAs(alice);

    const response = await post("{oops");

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("validation_error");
  });

  it("returns 400 when downPayment is not less than the system price", async () => {
    signInAs(alice);

    const response = await post({ ...valid, downPayment: 7200 });

    expect(response.status).toBe(400);
    expect((await response.json()).error.fields.downPayment).toBeDefined();
  });
});

describe("GET /api/quotes/:id", () => {
  it("returns the quote to its owner and to an admin, 404 to anyone else", async () => {
    const quote = await createQuoteAs(alice);

    signInAs(alice);
    expect((await getById(quote.id)).status).toBe(200);
    signInAs(bob);
    expect((await getById(quote.id)).status).toBe(404);
    signInAs(admin);
    const response = await getById(quote.id);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(quote);
  });

  it("includes the account owner, even when an admin reads it", async () => {
    const quote = await createQuoteAs(alice, { fullName: "Someone Else" });

    signInAs(admin);
    const body: Quote = await (await getById(quote.id)).json();

    expect(body.owner).toEqual({ name: "Alice Smith", email: "alice@test.com" });
    expect(quote.owner).toEqual(body.owner);
  });

  it("returns 404 for a malformed id", async () => {
    signInAs(alice);

    const response = await getById("not-a-uuid");

    expect(response.status).toBe(404);
  });

  it("returns 401 when signed out", async () => {
    const quote = await createQuoteAs(alice);
    signInAs(null);

    expect((await getById(quote.id)).status).toBe(401);
  });
});

describe("GET /api/quotes", () => {
  it("returns only the caller's quotes, newest first", async () => {
    const first = await createQuoteAs(alice, { systemSizeKw: 4 });
    const second = await createQuoteAs(alice, { systemSizeKw: 5 });
    await createQuoteAs(bob);

    signInAs(alice);
    const response = await list();
    const body: { quotes: QuoteSummary[] } = await response.json();

    expect(response.status).toBe(200);
    expect(body.quotes.map((quote) => quote.id)).toEqual([second.id, first.id]);
    expect(body.quotes[0]).toMatchObject({
      systemSizeKw: 5,
      systemPrice: 6000,
      riskBand: "A",
      owner: { name: "Alice Smith", email: "alice@test.com" },
    });
  });

  it("returns 403 for scope=all when the caller is not an admin", async () => {
    signInAs(alice);

    const response = await list("?scope=all");

    expect(response.status).toBe(403);
  });

  it("uses the role in the database, not the one in a stale session", async () => {
    // Alice's session cookie still says admin, but she has been demoted since signing in.
    signInAs({ ...alice, role: "admin" });

    const response = await list("?scope=all");

    expect(response.status).toBe(403);
  });

  it("lets an admin list everyone's quotes filtered by owner name or email", async () => {
    await createQuoteAs(alice);
    await createQuoteAs(bob);
    signInAs(admin);

    expect(await ownerEmails("?scope=all")).toEqual(["alice@test.com", "bob@test.com"]);
    expect(await ownerEmails("?scope=all&q=ALICE")).toEqual(["alice@test.com"]);
    expect(await ownerEmails("?scope=all&q=jones")).toEqual(["bob@test.com"]);
    expect(await ownerEmails("?scope=all&q=%25")).toEqual([]);
    expect(await ownerEmails("?scope=all&q=_")).toEqual([]);
    expect(await ownerEmails("?scope=all&q=%20")).toEqual(["alice@test.com", "bob@test.com"]);
  });

  it("ignores q for an admin's own list", async () => {
    await createQuoteAs(alice);
    signInAs(admin);

    const body = await (await list("?q=alice")).json();

    expect(body.quotes).toEqual([]);
  });
});
