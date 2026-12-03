import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { fill } from "pagetext-kit";
import { creatorShare } from "@/lib/rules";
import { text as t } from "./earn.text";

const BUDGET = 299;
const SALES = 10;
const money = (n: number) => `NT$${n.toLocaleString("en-US")}`;

export default function Earn() {
  const job = creatorShare(BUDGET);
  const resale = creatorShare(BUDGET) * SALES;
  const values = { job, resale };

  return (
    <section id="earn" className="wrap scroll-mt-20 pt-28">
      <div className="grid items-center gap-12 rounded-[32px] border border-line bg-white p-8 shadow-card sm:p-12 lg:grid-cols-2">
        <div>
          <p className="eyebrow">{t.eyebrow}</p>
          <h2 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">{t.title}</h2>
          <p className="mt-5 text-lg leading-relaxed text-ink/60">{t.lead}</p>
          <ul className="mt-6 space-y-2">
            {t.quotes.map((q) => (
              <li key={q} className="text-ink/45">
                {q}
              </li>
            ))}
          </ul>
          <Link href="/requests" className="btn mt-8 px-6 py-3 text-[15px]">
            {t.cta}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="rounded-3xl bg-paper p-6 sm:p-8">
          <p className="text-sm font-semibold text-ink/50">{t.calcTitle}</p>
          <dl className="mt-6 space-y-5">
            {t.rows.map((row) => (
              <div key={row.key} className="flex items-baseline justify-between gap-4 border-b border-line pb-5">
                <dt className="text-ink/65">{fill(row.label, { budget: BUDGET, sales: SALES })}</dt>
                <dd className="text-xl font-bold tabular-nums">{money(values[row.key])}</dd>
              </div>
            ))}
            <div className="flex items-baseline justify-between gap-4">
              <dt className="font-semibold">{t.total}</dt>
              <dd className="text-4xl font-black tabular-nums text-accent">{money(job + resale)}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-ink/45">{t.share}</p>
        </div>
      </div>
    </section>
  );
}
