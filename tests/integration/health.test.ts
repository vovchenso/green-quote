import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/health/route";
import { db } from "@/lib/db/client";

const call = () => GET(new Request("http://localhost/api/health"), {});

describe("GET /api/health", () => {
  afterEach(() => vi.restoreAllMocks());

  it("returns ok when db is reachable", async () => {
    const response = await call();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok", db: "ok" });
  });

  it("returns 503 when db query fails", async () => {
    vi.spyOn(db, "execute").mockRejectedValueOnce(new Error("down"));

    const response = await call();

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "degraded", db: "down" });
  });
});
