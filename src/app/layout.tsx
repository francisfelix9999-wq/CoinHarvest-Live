import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Coin Harvest Live",
  description: "Live harvest tracker, task ledger, and payout status.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
