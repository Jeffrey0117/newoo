import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { fill } from "pagetext-kit";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { canRead, getProduct } from "@/lib/products";
import ActionForm from "@/components/action-form";
import UserText from "@/components/user-text";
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
    <article className="pt-8">
      {waiting && <meta httpEquiv="refresh" content="4" />}
      <div className="flex items-start justify-between gap-6">
        <h1 className="text-2xl font-bold leading-snug sm:text-3xl">{p.title}</h1>
        <span className="shrink-0 text-2xl font-black">{fill(t.price, { price: p.price })}</span>
      </div>
      {p.sales > 0 && <p className="muted mt-2">{fill(t.sales, { n: p.sales })}</p>}

      {readable ? (
        <section className="card mt-6">
          <p className="label">{t.full}</p>
          <UserText value={p.content} />
        </section>
      ) : (
        <>
          <section className="card mt-6">
            <p className="label">{t.preview}</p>
            <p className="text-ink/75">{p.preview}</p>
          </section>
          {waiting ? (
            <p className="card mt-6 text-sm">{t.confirming}</p>
          ) : (
            <ActionForm action={buy} className="mt-6">
              <input type="hidden" name="id" value={p.id} />
              <button className="btn-accent">{fill(t.buy, { price: p.price })}</button>
              <p className="muted mt-2">{t.buyHint}</p>
            </ActionForm>
          )}
        </>
      )}

      <p className="muted mt-12">
        {t.origin}{" "}
        <Link href="/" className="underline">
          {t.post}
        </Link>
      </p>
    </article>
  );
}
