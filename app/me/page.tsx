import type { Metadata } from "next";
import Link from "next/link";
import { FileText, UserRound } from "lucide-react";
import { fill } from "pagetext-kit";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listByClient, listByWorker } from "@/lib/requests";
import { listPurchasesByBuyer } from "@/lib/products";
import { balances } from "@/lib/earnings";
import { getUser } from "@/lib/users";
import { getAffiliate } from "@/lib/affiliates";
import { listMyApplications } from "@/lib/applications";
import { unreadCount } from "@/lib/messages";
import RequestCard from "@/components/request-card";
import ActionForm from "@/components/action-form";
import PageHead from "@/components/page-head";
import Price from "@/components/price";
import LoginButton from "@/components/login-button";
import { savePayout } from "@/app/actions/account";
import { text as t } from "./page.text";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: t.title };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-4 text-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Empty({ text, href, cta }: { text: string; href: string; cta: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-dashed border-line px-5 py-6">
      <span className="text-ink/50">{text}</span>
      <Link href={href} className="btn-ghost">
        {cta}
      </Link>
    </div>
  );
}

export default async function MePage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="wrap flex flex-col items-center py-28 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-accent-soft text-accent-dark">
          <UserRound className="h-6 w-6" />
        </span>
        <h1 className="mt-6 text-3xl font-black">{t.loginTitle}</h1>
        <p className="mt-3 text-ink/55">{t.loginLead}</p>
        <LoginButton label={t.login} className="btn mt-8 px-8 py-3" />
      </div>
    );
  }
  const { saved } = await searchParams;
  const db = getDb();
  const mine = listByClient(db, user.id);
  const jobs = listByWorker(db, user.id);
  const bought = listPurchasesByBuyer(db, user.id);
  const applying = listMyApplications(db, user.id);
  const unread = (r: (typeof mine)[number]) => unreadCount(db, r, user.id);
  const money = balances(db, user.id);
  const profile = getUser(db, user.id);
  const stats = [
    { label: t.stats.owed, value: <Price value={money.owed} className="text-3xl" /> },
    { label: t.stats.paid, value: <Price value={money.paid} className="text-3xl text-ink/60" /> },
    { label: t.stats.mine, value: <span className="text-3xl font-black">{mine.length}</span> },
    { label: t.stats.jobs, value: <span className="text-3xl font-black">{jobs.length}</span> },
  ];

  return (
    <div className="wrap">
      <PageHead eyebrow={t.title} title={fill(t.hello, { name: user.name })} />
      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="card">
            <p className="text-sm text-ink/45">{s.label}</p>
            <div className="mt-2">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="mt-14 space-y-14">
        <Section title={t.mine}>
          {mine.length === 0 ? (
            <Empty text={t.mineEmpty} href="/#post" cta={t.mineCta} />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {mine.map((r) => (
                <RequestCard key={r.id} r={r} showStatus unread={unread(r)} />
              ))}
            </div>
          )}
        </Section>

        <Section title={t.jobs}>
          {jobs.length === 0 ? (
            <Empty text={t.jobsEmpty} href="/requests" cta={t.jobsCta} />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {jobs.map((r) => (
                <RequestCard key={r.id} r={r} showStatus unread={unread(r)} />
              ))}
            </div>
          )}
        </Section>

        {applying.length > 0 && (
          <Section title={t.applying}>
            <div className="grid gap-3 md:grid-cols-2">
              {applying.map((a) => (
                <Link key={a.id} href={`/requests/${a.request_id}`} className="card flex items-center justify-between gap-4 hover:border-ink/20">
                  <span className="font-medium">{a.title}</span>
                  <span className="shrink-0 text-sm text-ink/45">{t.applyingTag}</span>
                </Link>
              ))}
            </div>
          </Section>
        )}

        {bought.length > 0 && (
          <Section title={t.bought}>
            <div className="grid gap-3 md:grid-cols-2">
              {bought.map((b) => (
                <Link key={b.id} href={`/shop/${b.product_id}`} className="card flex items-center gap-3 hover:border-ink/20">
                  <FileText className="h-5 w-5 shrink-0 text-ink/40" />
                  <span className="font-medium">{b.title}</span>
                </Link>
              ))}
            </div>
          </Section>
        )}

        {(jobs.length > 0 || money.owed + money.paid > 0 || getAffiliate(db, user.id)) && (
          <Section title={t.payoutTitle}>
            <ActionForm action={savePayout} className="card max-w-2xl p-6">
              <p className="mb-3 text-sm text-ink/55">{t.payoutHint}</p>
              <input
                name="payout"
                defaultValue={profile?.payout_info ?? ""}
                placeholder={t.payoutPlaceholder}
                maxLength={500}
                aria-label={t.payoutTitle}
                className="field"
              />
              <div className="mt-4 flex items-center gap-3">
                <button className="btn">{t.save}</button>
                {saved && <span className="text-sm text-emerald-700">{t.saved}</span>}
              </div>
            </ActionForm>
          </Section>
        )}
      </div>
    </div>
  );
}
