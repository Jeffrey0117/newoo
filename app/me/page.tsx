import Link from "next/link";
import { fill } from "pagetext-kit";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listByClient, listByWorker } from "@/lib/requests";
import { listPurchasesByBuyer } from "@/lib/products";
import { balances } from "@/lib/earnings";
import { getUser } from "@/lib/users";
import RequestCard from "@/components/request-card";
import ActionForm from "@/components/action-form";
import { savePayout } from "@/app/actions/account";
import { text as t } from "./page.text";

export const dynamic = "force-dynamic";

export default async function MePage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const user = await getCurrentUser();
  if (!user) return <p className="pt-16 text-center text-lg">{t.loginTitle}</p>;
  const { saved } = await searchParams;
  const db = getDb();
  const mine = listByClient(db, user.id);
  const jobs = listByWorker(db, user.id);
  const bought = listPurchasesByBuyer(db, user.id);
  const money = balances(db, user.id);
  const profile = getUser(db, user.id);

  return (
    <div className="space-y-12 pt-8">
      <h1 className="text-3xl font-black">{t.title}</h1>

      <Section title={t.mine} empty={t.mineEmpty} count={mine.length}>
        {mine.map((r) => (
          <RequestCard key={r.id} r={r} showStatus />
        ))}
      </Section>

      <Section title={t.jobs} empty={t.jobsEmpty} count={jobs.length}>
        {jobs.map((r) => (
          <RequestCard key={r.id} r={r} showStatus />
        ))}
      </Section>

      {bought.length > 0 && (
        <Section title={t.bought} empty="" count={bought.length}>
          {bought.map((b) => (
            <Link key={b.id} href={`/shop/${b.product_id}`} className="card hover:border-ink/30">
              {b.title}
            </Link>
          ))}
        </Section>
      )}

      {(jobs.length > 0 || money.owed + money.paid > 0) && (
        <section>
          <h2 className="mb-3 text-xl font-bold">{t.earnings}</h2>
          <div className="card space-y-4">
            <div className="flex gap-6">
              <span className="text-lg font-bold">{fill(t.owed, { n: money.owed })}</span>
              <span className="muted self-center">{fill(t.paid, { n: money.paid })}</span>
            </div>
            <ActionForm action={savePayout}>
              <label className="label" htmlFor="payout">
                {t.payoutLabel}
              </label>
              <p className="muted mb-2">{t.payoutHint}</p>
              <input
                id="payout"
                name="payout"
                defaultValue={profile?.payout_info ?? ""}
                placeholder={t.payoutPlaceholder}
                maxLength={500}
                className="field"
              />
              <div className="mt-3 flex items-center gap-3">
                <button className="btn">{t.save}</button>
                {saved && <span className="muted">{t.saved}</span>}
              </div>
            </ActionForm>
          </div>
        </section>
      )}
    </div>
  );
}

function Section({ title, empty, count, children }: { title: string; empty: string; count: number; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">{title}</h2>
      {count === 0 ? <p className="muted">{empty}</p> : <div className="grid gap-3">{children}</div>}
    </section>
  );
}
