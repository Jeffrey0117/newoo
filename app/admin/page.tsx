import Link from "next/link";
import { notFound } from "next/navigation";
import { fill } from "pagetext-kit";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listAll } from "@/lib/requests";
import { listAllProducts } from "@/lib/products";
import { listOwed } from "@/lib/earnings";
import ActionForm from "@/components/action-form";
import StatusBadge from "@/components/status-badge";
import PageHead from "@/components/page-head";
import { adminComplete, adminPayout, adminRefund, adminRelease, adminToggleProduct } from "@/app/actions/admin";
import MaterialSection from "./material-section";
import { text as t } from "./page.text";

export const dynamic = "force-dynamic";

type Act = Parameters<typeof ActionForm>[0]["action"];

function Btn({ action, id, label, extra }: { action: Act; id: string; label: string; extra?: Record<string, string> }) {
  return (
    <ActionForm action={action}>
      <input type="hidden" name="id" value={id} />
      {Object.entries(extra ?? {}).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <button className="btn-ghost py-1 text-xs">{label}</button>
    </ActionForm>
  );
}

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user?.isAdmin) notFound();
  const db = getDb();
  const owed = listOwed(db);
  const requests = listAll(db);
  const products = listAllProducts(db);

  return (
    <div className="wrap">
      <PageHead title={t.title} />
      <div className="mt-10 space-y-12">

      <section>
        <h2 className="mb-3 text-xl font-bold">{t.owedTitle}</h2>
        {owed.length === 0 && <p className="muted">{t.owedEmpty}</p>}
        <div className="grid gap-2">
          {owed.map((o) => (
            <div key={o.user_id} className="card flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0 text-sm">
                <p className="font-medium">{`${o.name} · ${o.email}`}</p>
                <p className="muted">{o.payout_info || t.payoutMissing}</p>
              </div>
              <Btn action={adminPayout} id={o.user_id} label={fill(t.markPaid, { n: o.owed })} />
            </div>
          ))}
        </div>
      </section>

      <MaterialSection />

      <section>
        <h2 className="mb-1 text-xl font-bold">{t.requestsTitle}</h2>
        <p className="muted mb-3">{t.refundHint}</p>
        <div className="grid gap-2">
          {requests.map((r) => (
            <div key={r.id} className="card flex flex-wrap items-center gap-3 py-3 text-sm">
              <StatusBadge status={r.status} />
              <Link href={`/requests/${r.id}`} className="min-w-0 flex-1 truncate hover:underline">
                {r.title}
              </Link>
              <span className="font-semibold">{fill(t.price, { n: r.budget })}</span>
              {r.status === "claimed" && <Btn action={adminRelease} id={r.id} label={t.release} /> /* text-ok status code */}
              {r.status === "delivered" && <Btn action={adminComplete} id={r.id} label={t.complete} /> /* text-ok status code */}
              {["open", "claimed", "delivered"].includes(r.status) && <Btn action={adminRefund} id={r.id} label={t.refund} />}
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-bold">{t.productsTitle}</h2>
        <div className="grid gap-2">
          {products.map((p) => (
            <div key={p.id} className="card flex flex-wrap items-center gap-3 py-3 text-sm">
              <Link href={`/shop/${p.id}`} className="min-w-0 flex-1 truncate hover:underline">
                {p.title}
              </Link>
              {p.hidden === 1 && <span className="muted">{t.hiddenTag}</span>}
              <span className="muted">{fill(t.sales, { n: p.sales })}</span>
              <Btn
                action={adminToggleProduct}
                id={p.id}
                label={p.hidden ? t.show : t.hide}
                extra={{ hide: p.hidden ? "0" : "1" }}
              />
            </div>
          ))}
        </div>
      </section>
      </div>
    </div>
  );
}
