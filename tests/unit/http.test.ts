import { describe, expect, it } from "vitest";
import { z } from "zod";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { parseJson, withLogging } from "@/lib/http";

const request = (init?: RequestInit) => new Request("http://localhost/api/test", init);
const postJson = (body: string, headers: Record<string, string> = {}) =>
  request({ method: "POST", body, headers: { "content-type": "application/json", ...headers } });
const noContext = {};

describe("withLogging", () => {
  it("maps AppError to its status and error body", async () => {
    const handler = withLogging(async () => {
      throw new NotFoundError();
    });

    const response = await handler(request(), noContext);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: { code: "not_found", message: "Not found" } });
  });

  it("maps unknown errors to 500 without leaking the message", async () => {
    const handler = withLogging(async () => {
      throw new Error("secret");
    });

    const response = await handler(request(), noContext);
    const body = await response.text();

    expect(response.status).toBe(500);
    expect(body).not.toContain("secret");
    expect(JSON.parse(body).error.code).toBe("internal_error");
  });

  it("echoes x-request-id", async () => {
    const handler = withLogging(async () => Response.json({ ok: true }));

    const response = await handler(request({ headers: { "x-request-id": "abc-123" } }), noContext);

    expect(response.headers.get("x-request-id")).toBe("abc-123");
  });

  it.each([
    ["an overlong", "a".repeat(129)],
    ["a malformed", "abc 123 <script>"],
  ])("replaces %s x-request-id with a generated one", async (_, value) => {
    const handler = withLogging(async () => Response.json({ ok: true }));

    const response = await handler(request({ headers: { "x-request-id": value } }), noContext);

    expect(response.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("parseJson", () => {
  const schema = z.object({ name: z.string() });

  it("rejects invalid JSON with validation_error", async () => {
    const promise = parseJson(postJson("{oops"), schema);

    await expect(promise).rejects.toBeInstanceOf(ValidationError);
  });

  it("returns field errors when the schema fails", async () => {
    const promise = parseJson(postJson('{"name":1}'), schema);

    await expect(promise).rejects.toMatchObject({ fields: { name: expect.any(Array) } });
  });

  it("returns parsed data", async () => {
    const data = await parseJson(postJson('{"name":"Ann"}'), schema);

    expect(data).toEqual({ name: "Ann" });
  });

  it("accepts a JSON content type with a charset", async () => {
    const data = await parseJson(
      postJson('{"name":"Ann"}', { "content-type": "application/json; charset=utf-8" }),
      schema,
    );

    expect(data).toEqual({ name: "Ann" });
  });

  // Also stops cross-site form posts, which can only send form or text content types.
  it.each([
    ["text/plain", "text/plain", '{"name":"Ann"}'],
    // A Blob without a type sends no content-type header at all.
    ["a missing", undefined, new Blob(['{"name":"Ann"}'])],
  ])("rejects %s content type with 415", async (_, contentType, body) => {
    const headers = contentType ? { "content-type": contentType } : undefined;
    const promise = parseJson(request({ method: "POST", body, headers }), schema);

    await expect(promise).rejects.toMatchObject({ status: 415, code: "unsupported_media_type" });
  });

  it("rejects a body over 64 KB with 413", async () => {
    const promise = parseJson(postJson(JSON.stringify({ name: "a".repeat(70_000) })), schema);

    await expect(promise).rejects.toMatchObject({ status: 413, code: "payload_too_large" });
  });
});
