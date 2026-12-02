import "server-only";
import path from "node:path";
import { Font, renderToBuffer } from "@react-pdf/renderer";
import type { Quote } from "../types";
import { QuoteDocument } from "./quote-document";

// The built-in PDF fonts have no width for "€", so it overlaps the next digit; embed Inter instead.
// The files are listed in next.config.ts outputFileTracingIncludes so the standalone build ships them.
const FONT_DIR = path.join(process.cwd(), "src/features/quotes/pdf/fonts");
Font.register({
  family: "Inter",
  fonts: [
    { src: path.join(FONT_DIR, "inter-400.woff"), fontWeight: 400 },
    { src: path.join(FONT_DIR, "inter-700.woff"), fontWeight: 700 },
  ],
});
// Don't split words with hyphens.
Font.registerHyphenationCallback((word) => [word]);

export function renderQuotePdf(quote: Quote): Promise<Buffer> {
  return renderToBuffer(<QuoteDocument quote={quote} />);
}
