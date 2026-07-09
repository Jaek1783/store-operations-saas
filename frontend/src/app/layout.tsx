import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import FaviconSync from "@/components/FaviconSync";
import ConsoleShell from "@/components/layouts/ConsoleShell";
import { fetchBranding, resolveFaviconUrl } from "@/lib/branding";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const branding = await fetchBranding({ noStore: true });
  const favicon = resolveFaviconUrl(branding);

  return {
    title: branding.console_name || "WormsBro 관리 콘솔",
    description: "wormsbro.store 인프라·운영 관리 대시보드",
    icons: {
      icon: [{ url: favicon, type: favicon.endsWith(".ico") ? "image/x-icon" : "image/png" }],
      apple: [{ url: favicon }],
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <FaviconSync />
        <ConsoleShell>{children}</ConsoleShell>
      </body>
    </html>
  );
}
