import Link from "next/link";
import { getDb } from "@/lib/db";
import { listOpen } from "@/lib/requests";
import { listProducts } from "@/lib/products";
import PostForm from "@/components/post-form";
import RequestCard from "@/components/request-card";
import ProductCard from "@/components/product-card";
import { text as t } from "./page.text";

export const dynamic = "force-dynamic";

export default function Home() {
  const db = getDb();
  const open = listOpen(db, 6);
  const products = listProducts(db, 6);

  return (
    <>
      <section className="pt-10 sm:pt-16">
        <h1 className="text-4xl font-black tracking-tight sm:text-6xl">{t.hero}</h1>
        <p className="mt-4 max-w-2xl text-lg text-ink/70">{t.lead}</p>
        <div className="mt-8">
          <PostForm />
        </div>
      </section>

      <section className="mt-16">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-xl font-bold">{t.board}</h2>
          <Link href="/requests" className="muted hover:text-ink">
            {t.boardMore}
          </Link>
        </div>
        {open.length === 0 ? (
          <p className="muted">{t.boardEmpty}</p>
        ) : (
          <div className="grid gap-3">
            {open.map((r) => (
              <RequestCard key={r.id} r={r} />
            ))}
          </div>
        )}
      </section>

      {products.length > 0 && (
        <section className="mt-16">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-xl font-bold">{t.shop}</h2>
            <Link href="/shop" className="muted hover:text-ink">
              {t.shopMore}
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {products.map((p) => (
              <ProductCard key={p.id} p={p} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-16 grid gap-6 sm:grid-cols-4">
        {t.how.map((s, i) => (
          <div key={s.title}>
            <p className="text-sm font-bold text-accent">{i + 1}</p>
            <p className="mt-1 font-semibold">{s.title}</p>
            <p className="muted mt-1">{s.body}</p>
          </div>
        ))}
      </section>

      <section className="card mt-16 p-6 sm:p-8">
        <h2 className="text-2xl font-bold">{t.worker.title}</h2>
        <p className="mt-3 max-w-xl text-ink/70">{t.worker.body}</p>
        <Link href="/requests" className="btn mt-5">
          {t.worker.cta}
        </Link>
      </section>
    </>
  );
}
