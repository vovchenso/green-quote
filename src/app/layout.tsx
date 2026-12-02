import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GreenQuote",
  description: "Solar financing pre-qualification",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
