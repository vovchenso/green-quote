import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "@/proxy";

const callbackUrlOf = (response: Response) =>
  new URL(response.headers.get("location")!).searchParams.get("callbackUrl");

describe("proxy", () => {
  it("redirects signed-out visitors to sign-in, keeping path and query", () => {
    const response = proxy(new NextRequest("http://localhost/admin/quotes?q=demo"));

    expect(response.status).toBe(307);
    expect(callbackUrlOf(response)).toBe("/admin/quotes?q=demo");
  });

  it("lets requests with a session cookie through", () => {
    const request = new NextRequest("http://localhost/quotes", {
      headers: { cookie: "authjs.session-token=abc" },
    });

    expect(proxy(request).headers.get("location")).toBeNull();
  });
});
