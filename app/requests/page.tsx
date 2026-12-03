import type { Metadata } from "next";
import Link from "next/link";
import { Search, SearchX } from "lucide-react";
import { fill } from "pagetext-kit";
import { getDb } from "@/lib/db";
import { CATEGORIES, isCategory } from "@/lib/categories";
import { categoryCounts, searchOpen, type BoardQuery } from "@/lib/requests";
import RequestCard from "@/components/request-card";
import { categoryLabel } from "@/components/category-icon";
import { text as t } from "./page.text";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: t.metaTitle };

type Params = { q?: string; c?: string; b?: string; sort?: string };

const BUDGET_RANGES: Record<string, Pick<BoardQuery, "min" | "max">> = {
  low: { max: 199 },
  mid: { min: 200, max: 499 },
  high: { min: 500 },
};

function hrefWith(p: Params, patch: Params): string {
  const merged = { ...p, ...patch };
  const qs = new URLSearchParams(Object.entries(merged).filter(([, v]) => v) as [string, string][]);
  const s = qs.toString();
  return s ? `/requests?${s}` : "/requests";
}

function FilterLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm transition ${
        active ? "bg-ink font-semibold text-white" : "text-ink/65 hover:bg-ink/5 hover:text-ink"
      }`}
    >
      {children}
    </Link>
  );
}

export default async function RequestsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const db = getDb();
  const category = isCategory(p.c) ? p.c : undefined;
  const budget = BUDGET_RANGES[p.b ?? ""] ?? {};
  const sort = p.sort === "budget" ? "budget" : "new";
  const results = searchOpen(db, { q: p.q, category, ...budget, sort });
  const counts = categoryCounts(db);
  const total = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);
  const filtered = Boolean(p.q || category || p.b);

  return (
    <div className="wrap pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{t.title}</h1>
          <p className="mt-2 max-w-2xl text-ink/55">{t.lead}</p>
        </div>
      </div>

      <form action="/requests" className="mt-6 flex gap-2 rounded-2xl border border-line bg-white p-2 shadow-card">
        {category && <input type="hidden" name="c" value={category} />}
        {p.b && <input type="hidden" name="b" value={p.b} />}
        <div className="flex flex-1 items-center gap-2 px-3">
          <Search className="h-5 w-5 shrink-0 text-ink/35" />
          <input
            name="q"
            defaultValue={p.q ?? ""}
            placeholder={t.searchPlaceholder}
            className="w-full bg-transparent py-2 text-base outline-none placeholder:text-ink/35"
          />
        </div>
        <button className="btn-accent px-6 py-2.5">{t.search}</button>
      </form>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[220px_1fr]">
        <aside className="min-w-0 space-y-6">
          <div>
            <p className="mb-2 px-3 text-xs font-semibold text-ink/40">{t.categoryHead}</p>
            <nav className="flex gap-1 overflow-x-auto lg:flex-col">
              <FilterLink href={hrefWith(p, { c: "" })} active={!category}>
                <span className="whitespace-nowrap">{t.allCategories}</span>
                <span className="ml-3 tabular-nums opacity-60">{total}</span>
              </FilterLink>
              {CATEGORIES.map((c) => (
                <FilterLink key={c} href={hrefWith(p, { c })} active={category === c}>
                  <span className="whitespace-nowrap">{categoryLabel(c)}</span>
                  <span className="ml-3 tabular-nums opacity-60">{counts[c] ?? 0}</span>
                </FilterLink>
              ))}
            </nav>
          </div>
          <div className="hidden lg:block">
            <p className="mb-2 px-3 text-xs font-semibold text-ink/40">{t.budgetHead}</p>
            <nav className="flex flex-col gap-1">
              {t.budgets.map((b) => (
                <FilterLink key={b.key} href={hrefWith(p, { b: b.key })} active={(p.b ?? "") === b.key}>
                  {b.label}
                </FilterLink>
              ))}
            </nav>
          </div>
          <div className="hidden rounded-2xl border border-line bg-white p-5 lg:block">
            <p className="font-bold">{t.postCardTitle}</p>
            <p className="mt-1 text-sm text-ink/55">{t.postCardLead}</p>
            <Link href="/#post" className="btn-accent mt-4 w-full py-2.5 text-sm">
              {t.post}
            </Link>
          </div>
        </aside>

        <section className="min-w-0">
          <div className="mb-3 flex items-center justify-between gap-4">
            <p className="text-sm font-medium text-ink/55">{fill(t.count, { n: results.length })}</p>
            <div className="flex rounded-full border border-line bg-white p-0.5 text-sm">
              <Link
                href={hrefWith(p, { sort: "" })}
                className={`rounded-full px-3 py-1 ${sort === "new" ? "bg-ink text-white" : "text-ink/55"}`}
              >
                {t.sortNew}
              </Link>
              <Link
                href={hrefWith(p, { sort: "budget" })}
                className={`rounded-full px-3 py-1 ${sort === "budget" ? "bg-ink text-white" : "text-ink/55"}`}
              >
                {t.sortBudget}
              </Link>
            </div>
          </div>
          {results.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-line py-20 text-center">
              <SearchX className="h-8 w-8 text-ink/25" />
              <p className="mt-4 text-ink/55">{t.empty}</p>
              {filtered && (
                <Link href="/requests" className="btn-ghost mt-5">
                  {t.clear}
                </Link>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {results.map((r) => (
                <RequestCard key={r.id} r={r} />
              ))}
            </div>
          )}
          {results.some((r) => r.is_sample) && <p className="mt-4 text-xs text-ink/40">{t.sampleNote}</p>}
        </section>
      </div>
    </div>
  );
}
