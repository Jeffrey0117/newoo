import type { Metadata } from "next";
import "./globals.css";
import LetMeUseProvider from "@/components/letmeuse-provider";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { text as t } from "./layout.text";

export const metadata: Metadata = {
  title: t.title,
  description: t.description,
  openGraph: { title: t.title, description: t.description, type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant">
      <body className="font-sans">
        <SiteHeader />
        <main className="mx-auto min-h-[70vh] max-w-4xl px-5 pb-20">{children}</main>
        <SiteFooter />
        <LetMeUseProvider />
      </body>
    </html>
  );
}
