import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { connection } from "next/server";
import { Toaster } from "sonner";
import "./globals.css";
import { LoadingScreen } from "@/components/loading-screen";
import { PageMascot } from "@/components/page-mascot-wrapper";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Aitbaar | Participation you can trust", template: "%s | Aitbaar" },
  description:
    "Aitbaar by Zeppelin Labs: event attendance, self-service certificates and public certificate verification.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    apple: "/brand-shield.svg",
  },
  openGraph: {
    type: "website",
    title: "Aitbaar | Participation you can trust",
    description:
      "Event attendance, self-service certificates and public certificate verification.",
    images: [{ url: "/social-preview.svg", width: 1200, height: 630, alt: "Aitbaar" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Aitbaar | Participation you can trust",
    description: "Aitbaar: participation you can trust.",
    images: ["/social-preview.svg"],
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Every page renders per request, so Next.js can add the CSP nonce from src/proxy.ts to its scripts.
  await connection();
  return (
    <html lang="en" className={`${inter.variable} h-full`}>
      <body className="min-h-full flex flex-col">
        <Toaster position="top-right" expand={false} richColors closeButton />
        <LoadingScreen />
        <PageMascot />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
