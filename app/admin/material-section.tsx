import Link from "next/link";
import { fill } from "pagetext-kit";
import { getDb } from "@/lib/db";
import { getMaterial, listOrders } from "@/lib/material";
import { affiliateTable, materialDashboard } from "@/lib/material-stats";
import { formatDate } from "@/lib/format";
import { AFFILIATE_COMMISSION, MATERIAL_PRICE } from "@/lib/rules";
import ActionForm from "@/components/action-form";
import Price from "@/components/price";
import { adminRefundMaterial, adminSaveMaterial } from "@/app/actions/material";
import { text as t } from "./material-section.text";

function Tile({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="card py-4">
      <p className="text-sm text-ink/45">{label}</p>
      <div className="mt-1 text-2xl font-black tabular-nums">{children}</div>
    </div>
  );
}

function Dashboard() {
  const d = materialDashboard(getDb());
  const counts: [string, number][] = [
    [t.dash.sold, d.sold],
    [t.dash.refunded, d.refunded],
    [t.dash.referred, d.referred],
    [t.dash.affiliates, d.affiliates],
    [t.dash.clicks, d.clicks],
  ];
  const money: [string, number][] = [
    [t.dash.revenue, d.revenue],
    [t.commission.holding, d.commission.holding],
    [t.commission.payable, d.commission.payable],
    [t.commission.paid, d.commission.paid],
    [t.commission.reversed, d.commission.reversed],
  ];
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">{t.dashTitle}</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {counts.map(([label, v]) => (
          <Tile key={label} label={label}>
            <span className={v ? "" : "text-ink/30"}>{v}</span>
          </Tile>
        ))}
        {money.map(([label, v]) => (
          <Tile key={label} label={label}>
            <Price value={v} className={v ? "" : "text-ink/30"} />
          </Tile>
        ))}
      </div>
      <p className="muted mt-2 text-sm">{t.payoutNote}</p>
    </section>
  );
}

function Affiliates() {
  const rows = affiliateTable(getDb());
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">{t.affTitle}</h2>
      {rows.length === 0 && <p className="muted">{t.affEmpty}</p>}
      <div className="grid gap-2">
        {rows.map((a) => (
          <div key={a.user_id} className="card flex flex-wrap items-center gap-3 py-3 text-sm">
            <span className="font-mono font-semibold">{a.code}</span>
            <span className="min-w-0 flex-1 truncate">{`${a.name} · ${a.email}`}</span>
            <span className="muted">{fill(t.affRow, { clicks: a.clicks, orders: a.orders, refunded: a.refunded })}</span>
            <Price value={a.earned} />
          </div>
        ))}
      </div>
    </section>
  );
}

function Editor() {
  const m = getMaterial(getDb());
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-bold">{t.editTitle}</h2>
        <Link href="/material" className="text-sm underline underline-offset-4">
          {t.view}
        </Link>
      </div>
      <p className="muted mb-3 text-sm">{fill(t.editHint, { price: MATERIAL_PRICE, commission: AFFILIATE_COMMISSION })}</p>
      <ActionForm action={adminSaveMaterial} className="card space-y-4 p-6">
        <label className="block">
          <span className="label">{t.fTitle}</span>
          <input name="title" defaultValue={m.title} maxLength={120} className="field" />
        </label>
        <label className="block">
          <span className="label">{t.fSummary}</span>
          <textarea name="summary" defaultValue={m.summary} rows={8} className="field" />
        </label>
        <label className="block">
          <span className="label">{t.fContent}</span>
          <textarea name="content" defaultValue={m.content} rows={20} className="field font-mono text-sm" />
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="published" defaultChecked={m.published === 1} />
          {t.fPublished}
        </label>
        <button className="btn">{t.save}</button>
      </ActionForm>
    </section>
  );
}

function Orders() {
  const orders = listOrders(getDb());
  return (
    <section>
      <h2 className="mb-1 text-xl font-bold">{t.ordersTitle}</h2>
      <p className="muted mb-3">{t.refundHint}</p>
      {orders.length === 0 && <p className="muted">{t.ordersEmpty}</p>}
      <div className="grid gap-2">
        {orders.map((o) => (
          <div key={o.id} className="card flex flex-wrap items-center gap-3 py-3 text-sm">
            <span className="muted">{formatDate(o.paid_at)}</span>
            <span className="min-w-0 flex-1 truncate">{o.buyer_email}</span>
            <span className="muted">{o.affiliate_code ? fill(t.via, { code: o.affiliate_code }) : t.direct}</span>
            <Price value={o.amount} />
            {o.status === "refunded" ? (
              <span className="muted">{t.refundedTag}</span>
            ) : (
              <ActionForm action={adminRefundMaterial}>
                <input type="hidden" name="id" value={o.id} />
                <button className="btn-ghost py-1 text-xs">{t.refund}</button>
              </ActionForm>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

/** The material, its affiliates and its numbers, on /admin. */
export default function MaterialSection() {
  return (
    <>
      <Dashboard />
      <Affiliates />
      <Orders />
      <Editor />
    </>
  );
}
