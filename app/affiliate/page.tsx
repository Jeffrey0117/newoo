import type { Metadata } from "next";
import Link from "next/link";
import { fill } from "pagetext-kit";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { affiliateStats, getAffiliate, listCommissions } from "@/lib/affiliates";
import { getUser } from "@/lib/users";
import { formatDate } from "@/lib/format";
import { AFFILIATE_COMMISSION } from "@/lib/rules";
import ActionForm from "@/components/action-form";
import PageHead from "@/components/page-head";
import Price from "@/components/price";
import LoginButton from "@/components/login-button";
import CopyButton from "@/components/copy-button";
import { joinAffiliate } from "@/app/actions/material";
import { text as t } from "./page.text";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: t.eyebrow };

function site(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "");
}

const EARN_STEPS = [1, 10, 50, 100, 500];

function Bullets({ items }: { items: readonly string[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink/65">
      {items.map((r) => (
        <li key={r}>{r}</li>
      ))}
    </ul>
  );
}

function Pitch() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className="card space-y-3 p-6">
        <h2 className="font-bold">{t.doTitle}</h2>
        <Bullets items={t.doList} />
      </section>
      <section className="card space-y-3 p-6">
        <h2 className="font-bold">{t.earnTitle}</h2>
        <div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
          {EARN_STEPS.map((count) => (
            <div key={count} className="contents">
              <span className="text-ink/60">{fill(t.earnRow, { count })}</span>
              <Price value={count * AFFILIATE_COMMISSION} />
            </div>
          ))}
        </div>
        <p className="text-xs text-ink/45">{t.earnNote}</p>
      </section>
      <section className="card space-y-3 p-6">
        <h2 className="font-bold">{t.giveTitle}</h2>
        <Bullets items={t.giveList} />
      </section>
      <section className="card space-y-3 p-6">
        <h2 className="font-bold">{t.whoTitle}</h2>
        <p className="text-sm text-ink/65">{t.who}</p>
      </section>
    </div>
  );
}

function Rules() {
  return (
    <div className="space-y-3">
      <h2 className="font-bold">{t.rulesTitle}</h2>
      <Bullets items={t.rules} />
    </div>
  );
}

function Faq() {
  return (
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
  );
}

async function Dashboard({ userId, code }: { userId: string; code: string }) {
  const db = getDb();
  const s = affiliateStats(db, userId);
  const rows = listCommissions(db, userId);
  const hasPayout = Boolean(getUser(db, userId)?.payout_info);
  const money: [string, number][] = [
    [t.stats.holding, s.holding],
    [t.stats.payable, s.payable],
    [t.stats.paid, s.paid],
    [t.stats.reversed, s.reversed],
  ];
  return (
    <div className="space-y-10">
      <section className="card space-y-2 p-6">
        <p className="label">{t.linkLabel}</p>
        {/* text-ok referral URL, not wording */}
        <p className="select-all break-all font-mono text-lg font-semibold">{`${site()}/r/${code}`}</p>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-ink/50">{fill(t.codeLabel, { code })}</p>
          <span className="flex-1" />
          <CopyButton value={`${site()}/r/${code}`} />
          <Link href="/affiliate/kit" className="btn py-1.5 text-sm">
            {t.kitCta}
          </Link>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <div className="card">
          <p className="text-sm text-ink/45">{t.stats.clicks}</p>
          <p className="mt-2 text-3xl font-black">{s.clicks}</p>
        </div>
        <div className="card">
          <p className="text-sm text-ink/45">{t.stats.orders}</p>
          <p className="mt-2 text-3xl font-black">{s.orders - s.refunded}</p>
        </div>
        {money.map(([label, value]) => (
          <div key={label} className="card">
            <p className="text-sm text-ink/45">{label}</p>
            <Price value={value} className={`mt-2 block text-3xl ${value ? "" : "text-ink/30"}`} />
          </div>
        ))}
      </div>

      {!hasPayout && (
        <p className="text-sm text-ink/60">
          {t.payoutHint}{" "}
          <Link href="/me" className="font-medium underline underline-offset-4">
            {t.payoutCta}
          </Link>
        </p>
      )}

      <section>
        <h2 className="mb-3 text-xl font-bold">{t.listTitle}</h2>
        {rows.length === 0 && <p className="muted">{t.listEmpty}</p>}
        <div className="grid gap-2">
          {rows.map((r) => (
            <div key={`${r.source}-${r.order_id}`} className="card flex flex-wrap items-center gap-3 py-3 text-sm">
              <span className="muted">{formatDate(r.created_at)}</span>
              <span className="flex-1">
                {r.source === "affiliate_reversal" ? t.reversal : t.status[r.status]}
                {r.status === "owed" && r.available_at && new Date(r.available_at) > new Date()
                  ? ` · ${fill(t.availableFrom, { date: formatDate(r.available_at) })}`
                  : ""}
              </span>
              <Price value={r.amount} className={r.status === "void" ? "text-ink/30 line-through" : ""} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default async function AffiliatePage() {
  const user = await getCurrentUser();
  const affiliate = user ? getAffiliate(getDb(), user.id) : null;

  return (
    <div className="wrap">
      <PageHead eyebrow={t.eyebrow} title={fill(t.title, { n: AFFILIATE_COMMISSION })} lead={t.lead} />
      <div className="mt-10 max-w-4xl space-y-10">
        {affiliate && user ? (
          <Dashboard userId={user.id} code={affiliate.code} />
        ) : (
          <>
            <Pitch />
            {user ? (
              <ActionForm action={joinAffiliate} className="card space-y-5 p-6">
                <Rules />
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input type="checkbox" name="agree" required />
                  {t.agree}
                </label>
                <button className="btn-accent">{t.apply}</button>
              </ActionForm>
            ) : (
              <div className="card space-y-5 p-6">
                <Rules />
                <p className="font-medium">{t.loginTitle}</p>
                <LoginButton label={t.login} className="btn" />
              </div>
            )}
          </>
        )}
        <Faq />
      </div>
    </div>
  );
}
