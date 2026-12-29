import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const title = "How Compute Credit Lab models a GPU-backed loan";
const description = "The formulas, starter assumptions and sources behind a tool that tests whether GPUs can pay off the loan that bought them.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_WRITEUP_URL || "http://localhost:3001"),
  title,
  description,
  openGraph: { type: "article", title, description, images: [{ url: "/about-gpu.webp", width: 1920, height: 1080 }] },
  twitter: { card: "summary_large_image", title, description, images: ["/about-gpu.webp"] },
};

export const viewport: Viewport = { themeColor: "#ffffff", colorScheme: "light" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
