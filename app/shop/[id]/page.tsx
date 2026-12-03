import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Check, Loader2, Lock } from "lucide-react";
import { fill } from "pagetext-kit";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { canRead, getProduct } from "@/lib/products";
import ActionForm from "@/components/action-form";
import UserText from "@/components/user-text";
import Price from "@/components/price";
import { buy } from "@/app/actions/account";
import { text as t } from "./page.text";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = getProduct(getDb(), (await params).id);
  if (!p || p.hidden) return {};
  return { title: p.title, description: p.preview };
}

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ paid?: string }>;
}) {
  const [{ id }, { paid }] = await Promise.all([params, searchParams]);
  const user = await getCurrentUser();
  const db = getDb();
  const p = getProduct(db, id);
  if (!p) notFound();
  const readable = canRead(db, p, user?.id ?? null, user?.isAdmin);
  if (p.hidden && !readable) notFound();
  const waiting = paid === "1" && !readable;

  return (
    <div className="wrap pt-8">
      {waiting && <meta httpEquiv="refresh" content="4" />}
      <Link href="/shop" className="inline-flex items-center gap-1.5 text-sm text-ink/50 hover:text-ink">
        <ArrowLeft className="h-4 w-4" />
        {t.back}
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_340px]">
        <article className="min-w-0 space-y-6">
          <div>
            <p className="text-sm text-ink/45">
              {t.badge} · {p.sales > 0 ? fill(t.sales, { n: p.sales }) : t.fresh}
            </p>
            <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight sm:text-4xl">{p.title}</h1>
          </div>

          {readable ? (
            <section className="card p-6 sm:p-8">
              <p className="mb-4 border-b border-line pb-4 text-lg font-bold">{t.full}</p>
              <UserText value={p.content} className="text-[15px]" />
            </section>
          ) : (
            <section className="card relative overflow-hidden p-6 sm:p-8">
              <p className="label">{t.preview}</p>
              <p className="leading-relaxed text-ink/75">{p.preview}</p>
              <div className="mt-6 space-y-2" aria-hidden>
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

          <p className="text-sm text-ink/50">
            {t.origin}{" "}
            <Link href="/#post" className="font-medium text-ink underline underline-offset-4">
              {t.post}
            </Link>
          </p>
        </article>

        <aside className="card h-fit space-y-5 p-6 lg:sticky lg:top-24">
          <Price value={p.price} className="block text-4xl" />
          {readable ? (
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
            <ActionForm action={buy}>
              <input type="hidden" name="id" value={p.id} />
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
        </aside>
      </div>
    </div>
  );
}
