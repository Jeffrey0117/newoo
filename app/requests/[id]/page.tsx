import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Loader2, MessageSquareWarning } from "lucide-react";
import { fill } from "pagetext-kit";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getRequest } from "@/lib/requests";
import { formatDate } from "@/lib/format";
import StatusBadge from "@/components/status-badge";
import UserText from "@/components/user-text";
import { RequestPanel, RequestWork } from "@/components/request-actions";
import { text as t } from "./page.text";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const r = getRequest(getDb(), (await params).id);
  return r && r.status !== "unpaid" && r.status !== "cancelled" ? { title: r.title } : {};
}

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
  const involved = isClient || isWorker || isAdmin;
  const isPrivate = r.status === "unpaid" || r.status === "cancelled";
  if (isPrivate && !isClient && !isAdmin) notFound();
  const waitingForPayment = paid === "1" && r.status === "unpaid";
  const showRevisionNote = involved && Boolean(r.revision_note) && r.status === "claimed";
  const showDelivery = involved && Boolean(r.delivery) && r.status !== "claimed";

  return (
    <div className="wrap pt-8">
      {waitingForPayment && <meta httpEquiv="refresh" content="4" />}
      <Link href="/requests" className="inline-flex items-center gap-1.5 text-sm text-ink/50 hover:text-ink">
        <ArrowLeft className="h-4 w-4" />
        {t.back}
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_340px]">
        <article className="min-w-0 space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-ink/45">
              <StatusBadge status={r.status} />
              <span>{fill(t.posted, { date: formatDate(r.created_at) })}</span>
              <span aria-hidden>·</span>
              <span>{r.allow_resale ? t.resale : t.private}</span>
            </div>
            <h1 className="mt-4 text-3xl font-black leading-tight tracking-tight sm:text-4xl">{r.title}</h1>
          </div>

          {waitingForPayment && (
            <p className="card flex items-center gap-3 text-sm">
              <Loader2 className="h-4 w-4 animate-spin text-accent" />
              {t.confirming}
            </p>
          )}

          {r.detail && (
            <section className="card p-6">
              <p className="label">{t.detail}</p>
              <UserText value={r.detail} className="text-ink/80" />
            </section>
          )}

          {showRevisionNote && (
            <section className="card border-amber-200 bg-amber-50/50 p-6">
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-800">
                <MessageSquareWarning className="h-4 w-4" />
                {t.revisionNote}
              </p>
              <UserText value={r.revision_note ?? ""} />
            </section>
          )}

          {showDelivery && (
            <section className="card p-6 sm:p-8">
              <div className="mb-4 flex items-baseline justify-between gap-4 border-b border-line pb-4">
                <p className="text-lg font-bold">{t.delivery}</p>
                <span className="text-sm text-ink/45">{fill(t.deliveredAt, { date: formatDate(r.delivered_at) })}</span>
              </div>
              <UserText value={r.delivery ?? ""} className="text-[15px]" />
            </section>
          )}

          {r.product_id && involved && (
            <p className="text-sm text-ink/55">
              {t.listed}{" "}
              <Link href={`/shop/${r.product_id}`} className="font-medium text-ink underline underline-offset-4">
                {t.listedLink}
              </Link>
            </p>
          )}

          <RequestWork r={r} isClient={isClient} isWorker={isWorker} />
        </article>

        <div>
          <RequestPanel r={r} isClient={isClient} isWorker={isWorker} />
        </div>
      </div>
    </div>
  );
}
