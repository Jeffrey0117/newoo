import Link from "next/link";
import { fill } from "pagetext-kit";
import type { Product } from "@/lib/products";
import { text as t } from "./product-card.text";

export default function ProductCard({ p }: { p: Product }) {
  return (
    <Link href={`/shop/${p.id}`} className="card flex flex-col gap-2 transition hover:border-ink/30">
      <p className="font-semibold leading-snug">{p.title}</p>
      <p className="muted line-clamp-2">{p.preview}</p>
      <div className="mt-auto flex items-center justify-between pt-2">
        <span className="font-bold">{fill(t.price, { price: p.price })}</span>
        {p.sales > 0 && <span className="muted text-xs">{fill(t.sales, { n: p.sales })}</span>}
      </div>
    </Link>
  );
}
