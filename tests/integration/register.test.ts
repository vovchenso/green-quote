import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/auth/register/route";
import { resetDb } from "./setup/db";

const register = (body: unknown) =>
  POST(
    new Request("http://localhost/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    {},
  );

const valid = { fullName: "Ann Lee", email: "ann@example.com", password: "correct-horse" };

describe("POST /api/auth/register", () => {
  beforeEach(resetDb);

  it("creates a user with role user and no password hash in the response", async () => {
    const response = await register(valid);
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.user).toMatchObject({
      email: "ann@example.com",
      fullName: "Ann Lee",
      role: "user",
    });
    expect(JSON.stringify(body)).not.toContain("passwordHash");
  });

  it("ignores a role sent by the client", async () => {
    const response = await register({ ...valid, role: "admin" });

    expect(response.status).toBe(201);
    expect((await response.json()).user.role).toBe("user");
  });

  it("returns 400, not 500, for a NUL character in the name", async () => {
    const response = await register({ ...valid, fullName: "Ann\u0000 Lee" });

    expect(response.status).toBe(400);
    expect((await response.json()).error.fields.fullName).toEqual(["Remove invalid characters"]);
  });

  it("returns 409 for a duplicate email", async () => {
    await register(valid);

    const response = await register(valid);

    expect(response.status).toBe(409);
    expect((await response.json()).error.code).toBe("conflict");
  });

  it("stores the email lowercased and rejects the same email in another case", async () => {
    const first = await register({ ...valid, email: "Ann@Example.com" });
    expect((await first.json()).user.email).toBe("ann@example.com");

    const second = await register({ ...valid, email: "ANN@example.COM" });

    expect(second.status).toBe(409);
  });

  it("returns 400 with field errors for a short password", async () => {
    const response = await register({ ...valid, password: "short" });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.fields.password).toBeDefined();
  });

  it("returns 400 for a body that is not JSON", async () => {
    const response = await register("{oops");

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("validation_error");
  });
});
