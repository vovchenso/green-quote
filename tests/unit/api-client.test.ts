import { afterEach, describe, expect, it, vi } from "vitest";
import { postJson } from "@/lib/api-client";

const stubFetch = (implementation: () => Promise<Response>) => {
  const fetchMock = vi.fn<typeof fetch>(implementation);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

describe("postJson", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("posts the body as JSON and returns the parsed data", async () => {
    const fetchMock = stubFetch(async () => Response.json({ id: "q1" }, { status: 201 }));

    const result = await postJson<{ id: string }>("/api/quotes", { systemSizeKw: 6 });

    expect(result).toEqual({ ok: true, data: { id: "q1" } });
    expect(fetchMock).toHaveBeenCalledWith("/api/quotes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: '{"systemSizeKw":6}',
    });
  });

  it("returns the API error for an error response", async () => {
    const error = {
      code: "validation_error",
      message: "Invalid input",
      fields: { email: ["Bad"] },
    };
    stubFetch(async () => Response.json({ error }, { status: 400 }));

    expect(await postJson("/api/auth/register", {})).toEqual({ ok: false, error });
  });

  it("returns a network error when the request fails", async () => {
    stubFetch(async () => {
      throw new TypeError("Failed to fetch");
    });

    expect(await postJson("/api/quotes", {})).toEqual({
      ok: false,
      error: { code: "network_error", message: "Could not reach the server. Please try again." },
    });
  });

  it("returns a generic error when an error response is not JSON", async () => {
    stubFetch(async () => new Response("<html>Bad Gateway</html>", { status: 502 }));

    expect(await postJson("/api/quotes", {})).toEqual({
      ok: false,
      error: { code: "internal_error", message: "Something went wrong. Please try again." },
    });
  });
});
