import type { Metadata } from "next";
import { Inter, Noto_Sans_TC } from "next/font/google";
import "./globals.css";
import LetMeUseProvider from "@/components/letmeuse-provider";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { text as t } from "./layout.text";

const latin = Inter({ subsets: ["latin"], variable: "--font-latin", display: "swap" });
const tc = Noto_Sans_TC({ weight: ["400", "500", "700", "900"], variable: "--font-tc", display: "swap", preload: false });

export const metadata: Metadata = {
  title: { default: t.title, template: t.titleTemplate },
  description: t.description,
  openGraph: { title: t.title, description: t.description, type: "website", siteName: t.siteName },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant" className={`${latin.variable} ${tc.variable}`}>
      <body className="flex min-h-screen flex-col font-sans">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
        <LetMeUseProvider />
      </body>
    </html>
  );
}
