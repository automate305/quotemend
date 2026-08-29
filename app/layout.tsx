import type { Metadata } from "next";
import "./globals.css";

const vercelProductionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const metadataOrigin = vercelProductionHost
  ? `https://${vercelProductionHost}`
  : (process.env.SITE_URL ?? "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(metadataOrigin),
  title: "QuoteMend — HVAC revenue recovery",
  description:
    "Turn open HVAC estimates into booked work without living inside your field-service software.",
  openGraph: {
    title: "QuoteMend",
    description: "Turn open HVAC estimates into booked work.",
    images: [
      {
        url: "/og.jpg",
        width: 1200,
        height: 630,
        alt: "QuoteMend — Turn open HVAC estimates into booked work.",
      },
    ],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "QuoteMend",
    description: "Turn open HVAC estimates into booked work.",
    images: ["/og.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
