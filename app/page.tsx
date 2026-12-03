import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { fill } from "pagetext-kit";
import { getDb } from "@/lib/db";
import { CATEGORIES } from "@/lib/categories";
import { categoryCounts, listOpen } from "@/lib/requests";
import { listProducts } from "@/lib/products";
import HeroTabs from "@/components/hero-tabs";
import HowItWorks from "@/components/how-it-works";
import Compare from "@/components/compare";
import Earn from "@/components/earn";
import Faq from "@/components/faq";
import RequestCard from "@/components/request-card";
import ProductCard from "@/components/product-card";
import CategoryIcon, { categoryLabel } from "@/components/category-icon";
import { text as t } from "./page.text";

export const dynamic = "force-dynamic";

function SectionHead({ eyebrow, title, href, more }: { eyebrow: string; title: string; href?: string; more?: string }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="h-section mt-3">{title}</h2>
      </div>
      {href && (
        <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-ink/55 hover:text-ink">
          {more}
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

export default function Home() {
  const db = getDb();
  const open = listOpen(db, 8);
  const counts = categoryCounts(db);
  const products = listProducts(db, 6);

  return (
    <>
      <section className="wrap pb-4 pt-12 text-center sm:pt-20">
        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-medium text-ink/60 shadow-card">
          <span className="h-1.5 w-1.5 rounded-full bg-accent" />
          {t.badge}
        </span>
        <h1 className="mx-auto mt-6 max-w-3xl text-5xl font-black leading-[1.05] tracking-tight sm:text-7xl">{t.hero}</h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-ink/60">{t.lead}</p>
        <div className="mx-auto mt-9 max-w-3xl text-left">
          <HeroTabs />
        </div>
        <ul className="mx-auto mt-7 flex max-w-3xl flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-ink/55">
          {t.trust.map((item) => (
            <li key={item} className="inline-flex items-center gap-1.5">
              <Check className="h-4 w-4 text-accent" />
              {item}
            </li>
          ))}
        </ul>
      </section>

      <section className="wrap pt-20">
        <SectionHead eyebrow={t.catEyebrow} title={t.catTitle} />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {CATEGORIES.map((c) => (
            <Link
              key={c}
              href={`/requests?c=${c}`}
              className="group flex items-center gap-3 rounded-2xl border border-line bg-white p-4 transition hover:border-ink/25 hover:shadow-lift"
            >
              <CategoryIcon category={c} />
              <div className="min-w-0">
                <p className="font-semibold group-hover:text-accent-dark">{categoryLabel(c)}</p>
                <p className="text-sm tabular-nums text-ink/45">{fill(t.catCount, { n: counts[c] ?? 0 })}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="wrap pt-20">
        <SectionHead eyebrow={t.liveEyebrow} title={t.liveTitle} href="/requests" more={t.liveMore} />
        {open.length === 0 ? (
          <p className="card text-center text-ink/50">{t.liveEmpty}</p>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {open.map((r) => (
              <RequestCard key={r.id} r={r} />
            ))}
          </div>
        )}
      </section>

      {products.length > 0 && (
        <section className="wrap pt-20">
          <SectionHead eyebrow={t.shopEyebrow} title={t.shopTitle} href="/shop" more={t.shopMore} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => (
              <ProductCard key={p.id} p={p} />
            ))}
          </div>
        </section>
      )}

      <HowItWorks />
      <Compare />
      <Earn />
      <Faq />
    </>
  );
}
