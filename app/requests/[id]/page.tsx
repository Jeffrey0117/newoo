import Link from "next/link";
import { notFound } from "next/navigation";
import { fill } from "pagetext-kit";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getRequest } from "@/lib/requests";
import { formatDate } from "@/lib/format";
import StatusBadge from "@/components/status-badge";
import UserText from "@/components/user-text";
import RequestActions from "@/components/request-actions";
import { text as t } from "./page.text";

export const dynamic = "force-dynamic";

export default async function RequestPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ paid?: string }>;
}) {
  const [{ id }, { paid }] = await Promise.all([params, searchParams]);
  const user = await getCurrentUser();
  const r = getRequest(getDb(), id);
  if (!r) notFound();

  const isClient = user?.id === r.client_id;
  const isWorker = Boolean(user && user.id === r.worker_id);
  const isAdmin = Boolean(user?.isAdmin);
  const isPrivate = r.status === "unpaid" || r.status === "cancelled";
  if (isPrivate && !isClient && !isAdmin) notFound();
  const canSeeDelivery = (isClient || isWorker || isAdmin) && Boolean(r.delivery);
  const waitingForPayment = paid === "1" && r.status === "unpaid";
  const showRevisionNote = Boolean(r.revision_note) && r.status === "claimed" && (isWorker || isClient || isAdmin);

  return (
    <article className="pt-8">
      {waitingForPayment && <meta httpEquiv="refresh" content="4" />}
      <div className="flex items-center gap-3">
        <StatusBadge status={r.status} />
        <span className="muted">{fill(t.posted, { date: formatDate(r.created_at) })}</span>
      </div>
      <div className="mt-4 flex items-start justify-between gap-6">
        <h1 className="text-2xl font-bold leading-snug sm:text-3xl">{r.title}</h1>
        <span className="shrink-0 text-2xl font-black">{fill(t.price, { price: r.budget })}</span>
      </div>
      {r.detail && <UserText value={r.detail} className="mt-4 text-ink/75" />}

      {waitingForPayment && <p className="card mt-6 text-sm">{t.confirming}</p>}

      {showRevisionNote && (
        <div className="card mt-6 border-accent/40">
          <p className="label">{t.revisionNote}</p>
          <UserText value={r.revision_note ?? ""} />
        </div>
      )}

      {canSeeDelivery && (
        <section className="card mt-6">
          <p className="label">{t.delivery}</p>
          <UserText value={r.delivery!} />
        </section>
      )}

      {r.product_id && (isClient || isWorker || isAdmin) && (
        <p className="muted mt-4">
          {t.listed}{" "}
          <Link href={`/shop/${r.product_id}`} className="underline">
            {t.listedLink}
          </Link>
        </p>
      )}

      <div className="mt-8">
        <RequestActions r={r} isClient={isClient} isWorker={isWorker} loggedIn={Boolean(user)} />
      </div>
    </article>
  );
}
