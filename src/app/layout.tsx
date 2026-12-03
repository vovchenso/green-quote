import type { Metadata } from "next";
import { Nav } from "@/components/nav/nav";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "GreenQuote", template: "%s · GreenQuote" },
  description: "Solar financing pre-qualification",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:rounded focus:bg-white focus:p-2"
        >
          Skip to content
        </a>
        <Nav />
        <main id="main" className="mx-auto max-w-3xl p-4">
          {children}
        </main>
      </body>
    </html>
  );
}
