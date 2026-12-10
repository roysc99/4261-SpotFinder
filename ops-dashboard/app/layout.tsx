import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SpotFinder Ops",
  description: "Live seat capacity, prompt telemetry, performance and feature flags for SpotFinder.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
