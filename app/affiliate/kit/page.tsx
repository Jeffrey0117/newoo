import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getAffiliate } from "@/lib/affiliates";
import PageHead from "@/components/page-head";
import CopyButton from "@/components/copy-button";
import { LINK_SLOT, posts, themes } from "./posts.text";
import { text as t } from "./page.text";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: t.eyebrow };

function site(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "");
}

export default async function KitPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const user = await getCurrentUser();
  const affiliate = user ? getAffiliate(getDb(), user.id) : null;
  if (!affiliate) redirect("/affiliate");
  const link = `${site()}/r/${affiliate.code}`;
  const theme = Math.min(Math.max(Number((await searchParams).t) || 0, 0), themes.length - 1);
  const shown = posts.filter((p) => p.theme === theme);

  return (
    <div className="wrap">
      <PageHead eyebrow={t.eyebrow} title={t.title} lead={t.lead}>
        <Link href="/affiliate" className="btn-ghost">
          {t.back}
        </Link>
      </PageHead>
      <div className="mt-8 max-w-4xl space-y-8">
        <section className="card space-y-2 p-5 text-sm text-ink/65">
          <p className="font-medium text-ink">{t.rulesTitle}</p>
          <ul className="list-disc space-y-1 pl-5">
            {t.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <p className="pt-2">{t.threadsNote}</p>
        </section>

        <nav className="flex flex-wrap gap-2">
          {themes.map((name, i) => (
            <Link
              key={name}
              href={`/affiliate/kit?t=${i}`}
              className={i === theme ? "btn py-1.5 text-sm" : "btn-ghost py-1.5 text-sm"}
            >
              {name}
            </Link>
          ))}
        </nav>

        <div className="grid gap-3">
          {shown.map((p) => {
            const body = p.text.replaceAll(LINK_SLOT, link);
            return (
              <article key={p.n} className="card space-y-3 p-5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink/45">
                  <span className="font-mono">{`#${String(p.n).padStart(2, "0")}` /* text-ok post number */}</span>
                  <span className="rounded-full bg-ink/[0.05] px-2 py-0.5">{t.kinds[p.kind]}</span>
                  <span>{p.who}</span>
                  <span className="flex-1" />
                  <CopyButton value={body} />
                </div>
                <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{body}</p>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
