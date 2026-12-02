import { DrizzleQueryError } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { serializeError } from "@/lib/logger";

describe("serializeError", () => {
  it("drops bound parameters from failed database queries", () => {
    const cause = Object.assign(new Error("violates foreign key constraint"), { code: "23503" });
    const error = new DrizzleQueryError(
      "insert into users (email, password_hash) values ($1, $2)",
      ["ann@example.com", "$2b$10$secret-hash"],
      cause,
    );

    const serialized = JSON.stringify(serializeError(error));

    expect(serialized).not.toContain("secret-hash");
    expect(serialized).not.toContain("ann@example.com");
    expect(serialized).toContain("insert into users");
    expect(serialized).toContain("23503");
  });

  it("keeps message and stack for ordinary errors", () => {
    const serialized = serializeError(new Error("boom"));

    expect(serialized).toMatchObject({ type: "Error", message: "boom" });
    expect(serialized.stack).toContain("boom");
  });
});
