import type { Metadata } from "next";
import Link from "next/link";
import { PackageOpen } from "lucide-react";
import { getDb } from "@/lib/db";
import { listProducts } from "@/lib/products";
import ProductCard from "@/components/product-card";
import PageHead from "@/components/page-head";
import { text as t } from "./page.text";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: t.eyebrow };

export default function ShopPage() {
  const products = listProducts(getDb(), 200);
  return (
    <div className="wrap">
      <PageHead eyebrow={t.eyebrow} title={t.title} lead={t.lead} />
      {products.length === 0 ? (
        <div className="mt-10 flex flex-col items-center rounded-3xl border border-dashed border-line py-20 text-center">
          <PackageOpen className="h-8 w-8 text-ink/25" />
          <p className="mt-4 text-ink/55">{t.empty}</p>
          <Link href="/#post" className="btn-ghost mt-5">
            {t.emptyCta}
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => (
            <ProductCard key={p.id} p={p} />
          ))}
        </div>
      )}
    </div>
  );
}
