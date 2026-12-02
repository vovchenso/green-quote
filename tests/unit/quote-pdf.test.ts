import { describe, expect, it } from "vitest";
import { quotePdfFilename } from "@/features/quotes/pdf/filename";

describe("quotePdfFilename", () => {
  it("names the file by date and a short id so same-day quotes don't collide", () => {
    const quote = {
      id: "32d8b606-87cc-4b9f-9190-826e1aab89d3",
      createdAt: "2026-12-02T17:15:00.000Z",
    };

    expect(quotePdfFilename(quote)).toBe("greenquote-quote-2026-12-02-32d8b606.pdf");
  });
});
