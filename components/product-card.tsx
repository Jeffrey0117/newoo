import Link from "next/link";
import { FileText } from "lucide-react";
import { fill } from "pagetext-kit";
import type { Product } from "@/lib/products";
import Price from "./price";
import { text as t } from "./product-card.text";

export default function ProductCard({ p }: { p: Product }) {
  return (
    <Link
      href={`/shop/${p.id}`}
      className="card group flex flex-col transition hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-lift"
    >
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink text-white">
        <FileText className="h-5 w-5" />
      </span>
      <p className="mt-4 text-[17px] font-semibold leading-snug">{p.title}</p>
      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink/50">{p.preview}</p>
      <div className="mt-auto flex items-center justify-between pt-5">
        <Price value={p.price} className="text-lg" />
        <span className="text-xs text-ink/45">{p.sales > 0 ? fill(t.sales, { n: p.sales }) : t.fresh}</span>
      </div>
    </Link>
  );
}
