import { getDb } from "@/lib/db";
import { listProducts } from "@/lib/products";
import ProductCard from "@/components/product-card";
import { text as t } from "./page.text";

export const dynamic = "force-dynamic";

export default function ShopPage() {
  const products = listProducts(getDb(), 200);
  return (
    <section className="pt-8">
      <h1 className="text-3xl font-black">{t.title}</h1>
      <p className="mt-2 max-w-2xl text-ink/70">{t.lead}</p>
      {products.length === 0 ? (
        <p className="muted mt-8">{t.empty}</p>
      ) : (
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {products.map((p) => (
            <ProductCard key={p.id} p={p} />
          ))}
        </div>
      )}
    </section>
  );
}
