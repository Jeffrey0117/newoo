import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Check, Loader2, Lock } from "lucide-react";
import { fill } from "pagetext-kit";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getMaterial, ownsMaterial } from "@/lib/material";
import { AFFILIATE_COMMISSION, MATERIAL_PRICE } from "@/lib/rules";
import ActionForm from "@/components/action-form";
import Markdown from "@/components/markdown";
import Price from "@/components/price";
import { buyMaterial } from "@/app/actions/material";
import { text as t } from "./page.text";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const m = getMaterial(getDb());
  if (!m.published) return {};
  const plain = m.summary.replace(/[*_>#`|]/g, "").replace(/\s+/g, " ").trim();
  return { title: m.title, description: plain.slice(0, 160) };
}

export default async function MaterialPage({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  const { paid } = await searchParams;
  const user = await getCurrentUser();
  const db = getDb();
  const m = getMaterial(db);
  if (!m.published && !user?.isAdmin) notFound();
  const owned = ownsMaterial(db, user?.id ?? null);
  const readable = owned || Boolean(user?.isAdmin);
  const waiting = paid === "1" && !owned;

  return (
    <div className="wrap pt-10">
      {waiting && <meta httpEquiv="refresh" content="4" />}
      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <article className="min-w-0 space-y-6">
          <div>
            <p className="text-sm text-ink/45">
              {t.badge}
              {!m.published && ` ${t.draft}`}
            </p>
            <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight sm:text-4xl">{m.title || t.untitled}</h1>
          </div>
          {m.summary && <Markdown value={m.summary} className="text-ink/75" />}

          {readable ? (
            <section className="card p-6 sm:p-8">
              <p className="mb-4 border-b border-line pb-4 text-lg font-bold">{t.full}</p>
              <Markdown value={m.content} />
            </section>
          ) : (
            <section className="card p-6 sm:p-8">
              <div className="space-y-2" aria-hidden>
                {[92, 78, 85, 60].map((w) => (
                  <div key={w} className="h-3 rounded-full bg-ink/[0.06]" style={{ width: `${w}%` }} />
                ))}
              </div>
              <p className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-ink/50">
                <Lock className="h-4 w-4" />
                {t.locked}
              </p>
            </section>
          )}

          <section>
            <h2 className="mb-3 text-xl font-bold">{t.faqTitle}</h2>
            <div className="grid gap-2">
              {t.faq.map((f) => (
                <details key={f.q} className="card py-3">
                  <summary className="cursor-pointer font-medium">{f.q}</summary>
                  <p className="mt-2 text-sm text-ink/65">{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        </article>

        <aside className="card h-fit space-y-5 p-6 lg:sticky lg:top-24">
          <Price value={MATERIAL_PRICE} className="block text-4xl" />
          {owned ? (
            <p className="flex items-center gap-2 text-sm font-medium text-emerald-700">
              <Check className="h-4 w-4" />
              {t.owned}
            </p>
          ) : waiting ? (
            <p className="flex items-center gap-2 text-sm">
              <Loader2 className="h-4 w-4 animate-spin text-accent" />
              {t.confirming}
            </p>
          ) : (
            <ActionForm action={buyMaterial}>
              <button className="btn-accent w-full">{t.buy}</button>
            </ActionForm>
          )}
          <ul className="space-y-2.5 border-t border-line pt-5">
            {t.perks.map((perk) => (
              <li key={perk} className="flex items-start gap-2 text-sm text-ink/60">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                {perk}
              </li>
            ))}
          </ul>
          <div className="border-t border-line pt-5 text-sm">
            <p className="text-ink/60">{fill(t.promo, { n: AFFILIATE_COMMISSION })}</p>
            <Link href="/affiliate" className="mt-2 inline-block font-medium underline underline-offset-4">
              {t.promoCta}
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
