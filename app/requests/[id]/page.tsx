import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, BadgeCheck, Clock, Info, Loader2, MessageSquareWarning } from "lucide-react";
import { fill } from "pagetext-kit";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getRequest, listSimilar } from "@/lib/requests";
import { formatDate } from "@/lib/format";
import StatusBadge from "@/components/status-badge";
import UserText from "@/components/user-text";
import RequestCard from "@/components/request-card";
import CategoryIcon, { categoryLabel, dueLabel } from "@/components/category-icon";
import { timeAgo } from "@/components/time-ago";
import { ApplicantList, RequestPanel, RequestWork } from "@/components/request-actions";
import ChatThread from "@/components/chat-thread";
import { applicantCount, listApplicants, myApplication } from "@/lib/applications";
import { canReadThread, listThread, markSeen, threadOpen } from "@/lib/messages";
import { toChatMessages } from "@/lib/chat-view";
import { text as t } from "./page.text";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const r = getRequest(getDb(), (await params).id);
  return r && r.status !== "unpaid" && r.status !== "cancelled" ? { title: r.title } : {};
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex items-center gap-1 rounded-md bg-ink/[0.04] px-2 py-1 text-sm text-ink/65">{children}</span>;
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
  const db = getDb();
  const r = getRequest(db, id);
  if (!r) notFound();

  const isClient = user?.id === r.client_id;
  const isWorker = Boolean(user && user.id === r.worker_id);
  const isAdmin = Boolean(user?.isAdmin);
  const involved = isClient || isWorker || isAdmin;
  const isPrivate = r.status === "unpaid" || r.status === "cancelled";
  if (isPrivate && !isClient && !isAdmin) notFound();
  const sample = Boolean(r.is_sample);
  const waitingForPayment = paid === "1" && r.status === "unpaid";
  const showRevisionNote = involved && Boolean(r.revision_note) && r.status === "claimed";
  const showDelivery = involved && Boolean(r.delivery) && r.status !== "claimed";
  const isOpen = r.status === "open";
  const showStatus = !sample && !isOpen;
  const similar = isOpen ? listSimilar(db, r) : [];
  const applying = {
    mine: user && !isClient ? (myApplication(db, r.id, user.id)?.status ?? null) : null,
    count: isOpen ? applicantCount(db, r.id) : 0,
  };
  const applicants = isOpen && (isClient || isAdmin) ? listApplicants(db, r.id) : [];
  const showChat = Boolean(user) && canReadThread(r, user?.id ?? null, isAdmin);
  const chat = showChat ? toChatMessages(listThread(db, r), r, user!.id) : [];
  if (showChat && (isClient || isWorker)) markSeen(db, r.id, user!.id);

  return (
    <div className="wrap pt-8">
      {waitingForPayment && <meta httpEquiv="refresh" content="4" />}
      <Link href="/requests" className="inline-flex items-center gap-1.5 text-sm text-ink/50 hover:text-ink">
        <ArrowLeft className="h-4 w-4" />
        {t.back}
      </Link>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_340px]">
        <article className="min-w-0 space-y-5">
          {sample && (
            <p className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              {t.sampleBanner}
            </p>
          )}

          <header className="card p-6 sm:p-7">
            <div className="flex items-start gap-4">
              <CategoryIcon category={r.category} size="lg" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink/50">
                  {categoryLabel(r.category)}
                  {!sample && <span className="text-ink/35">{` · ${timeAgo(r.created_at)}`}</span>}
                </p>
                <h1 className="mt-1 text-2xl font-black leading-snug tracking-tight sm:text-3xl">{r.title}</h1>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              {showStatus && <StatusBadge status={r.status} />}
              {sample && <Chip>{t.sample}</Chip>}
              {!sample && r.paid_at && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-sm font-medium text-emerald-700">
                  <BadgeCheck className="h-4 w-4" />
                  {t.paid}
                </span>
              )}
              <Chip>
                <Clock className="h-3.5 w-3.5" />
                {dueLabel(r.due_days)}
              </Chip>
              <Chip>{r.allow_resale ? t.resale : t.private}</Chip>
            </div>
          </header>

          {waitingForPayment && (
            <p className="card flex items-center gap-3 text-sm">
              <Loader2 className="h-4 w-4 animate-spin text-accent" />
              {t.confirming}
            </p>
          )}

          <section className="card p-6 sm:p-7">
            <h2 className="text-lg font-bold">{t.detail}</h2>
            <div className="mt-3">
              {r.detail ? <UserText value={r.detail} className="text-ink/80" /> : <p className="text-ink/50">{t.noDetail}</p>}
            </div>
            <h2 className="mt-7 text-lg font-bold">{t.rulesTitle}</h2>
            <ul className="mt-3 space-y-2 text-[15px] text-ink/70">
              {t.rules.map((rule) => (
                <li key={rule} className="flex gap-2.5">
                  <span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-ink/40" />
                  {rule}
                </li>
              ))}
            </ul>
          </section>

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

          {isClient && <ApplicantList r={r} applicants={applicants} />}

          {showChat && <ChatThread requestId={r.id} initial={chat} open={threadOpen(r)} canPost={isClient || isWorker} />}

          <RequestWork r={r} isClient={isClient} isWorker={isWorker} />

          {similar.length > 0 && (
            <section className="pt-4">
              <h2 className="mb-3 text-lg font-bold">{t.similar}</h2>
              <div className="space-y-3">
                {similar.map((s) => (
                  <RequestCard key={s.id} r={s} />
                ))}
              </div>
            </section>
          )}
        </article>

        <div>
          <RequestPanel r={r} isClient={isClient} isWorker={isWorker} applying={applying} />
        </div>
      </div>
    </div>
  );
}
