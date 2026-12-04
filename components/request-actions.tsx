import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { fill } from "pagetext-kit";
import type { InfoRequest, RequestStatus } from "@/lib/requests";
import type { Applicant, ApplicationStatus } from "@/lib/applications";
import { APPLY_NOTE_MAX, MAX_REVISIONS, creatorShare } from "@/lib/rules";
import ActionForm from "./action-form";
import Price from "./price";
import {
  accept,
  apply,
  askRevision,
  cancelRequest,
  payRequest,
  pick,
  release,
  submitDelivery,
  withdrawApplication,
} from "@/app/actions/requests";
import { text as t } from "./request-actions.text";

type Role = { isClient: boolean; isWorker: boolean };
/** How this viewer stands on an open request: their own application, and how many are waiting. */
type Applying = { mine: ApplicationStatus | null; count: number };

const STEP: Partial<Record<RequestStatus, number>> = { unpaid: 0, open: 1, claimed: 2, delivered: 3, completed: 4 };

function Hidden({ id }: { id: string }) {
  return <input type="hidden" name="id" value={id} />;
}

function Progress({ status }: { status: RequestStatus }) {
  const done = STEP[status] ?? 0;
  return (
    <ol className="space-y-3">
      {t.progress.map((label, i) => {
        const reached = i < done;
        return (
          <li key={label} className={`flex items-center gap-3 text-sm ${reached ? "text-ink" : "text-ink/35"}`}>
            <span
              className={`grid h-5 w-5 place-items-center rounded-full border ${
                reached ? "border-ink bg-ink text-white" : "border-line bg-white"
              }`}
            >
              {reached && <Check className="h-3 w-3" />}
            </span>
            {label}
          </li>
        );
      })}
    </ol>
  );
}

/** Link that opens the home composer filled in like this request. */
export function similarHref(r: InfoRequest): string {
  const qs = new URLSearchParams({ title: r.title, budget: String(r.budget), c: r.category, due: String(r.due_days) });
  return `/?${qs.toString()}#post`;
}

function ApplyBox({ r, mine }: { r: InfoRequest; mine: ApplicationStatus | null }) {
  const note = (s: string) => <p className="text-sm leading-relaxed text-ink/55">{s}</p>;
  if (mine === "pending")
    return (
      <div className="space-y-3">
        {note(t.applied)}
        <ActionForm action={withdrawApplication}>
          <Hidden id={r.id} />
          <button className="btn-ghost w-full">{t.withdraw}</button>
        </ActionForm>
      </div>
    );
  if (mine === "released") return note(t.released);
  return (
    <ActionForm action={apply} className="space-y-3">
      <Hidden id={r.id} />
      <label className="block">
        <span className="label">{t.applyNote}</span>
        <textarea name="note" rows={3} maxLength={APPLY_NOTE_MAX} placeholder={t.applyPlaceholder} className="field text-sm" />
      </label>
      <button className="btn-accent w-full">{t.apply}</button>
      {note(t.applyHint)}
    </ActionForm>
  );
}

function PanelAction({ r, isClient, isWorker, applying }: { r: InfoRequest; applying: Applying } & Role) {
  const note = (s: string) => <p className="text-sm leading-relaxed text-ink/55">{s}</p>;
  if (r.is_sample)
    return (
      <div className="space-y-3">
        {note(t.sampleHint)}
        <Link href={similarHref(r)} className="btn-accent w-full">
          {t.postSimilar}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  switch (r.status) {
    case "unpaid":
      if (!isClient) return null;
      return (
        <div className="space-y-3">
          <ActionForm action={payRequest}>
            <Hidden id={r.id} />
            <button className="btn-accent w-full">{t.pay}</button>
          </ActionForm>
          {note(t.payHint)}
          <ActionForm action={cancelRequest}>
            <Hidden id={r.id} />
            <button className="w-full text-center text-sm text-ink/40 hover:text-ink">{t.cancel}</button>
          </ActionForm>
        </div>
      );
    case "open":
      if (isClient) return note(applying.count > 0 ? fill(t.applicantsWaiting, { n: applying.count }) : t.waitingClaim);
      return <ApplyBox r={r} mine={applying.mine} />;
    case "claimed":
      if (isWorker)
        return (
          <div className="space-y-3">
            {note(t.inProgressWorker)}
            <ActionForm action={release}>
              <Hidden id={r.id} />
              <button className="btn-ghost w-full">{t.release}</button>
            </ActionForm>
          </div>
        );
      return note(isClient ? t.inProgressClient : applying.mine === "pending" ? t.notPicked : t.takenOther);
    case "delivered":
      if (isClient)
        return (
          <div className="space-y-3">
            {note(t.reviewHint)}
            <ActionForm action={accept}>
              <Hidden id={r.id} />
              <button className="btn-accent w-full">{t.accept}</button>
            </ActionForm>
          </div>
        );
      return note(isWorker ? t.waitingAccept : t.takenOther);
    case "completed":
      return note(t.completed);
    case "refunded":
      return note(t.refunded);
    default:
      return null;
  }
}

/** Side panel: price, progress and the one next step for this viewer. */
export function RequestPanel({ r, isClient, isWorker, applying }: { r: InfoRequest; applying: Applying } & Role) {
  return (
    <aside className="card space-y-6 p-6 lg:sticky lg:top-24">
      <div>
        <p className="text-sm text-ink/45">{t.budget}</p>
        <Price value={r.budget} className="mt-1 block text-4xl" />
        <p className="mt-2 text-sm font-medium text-accent-dark">{fill(t.earn, { n: creatorShare(r.budget) })}</p>
      </div>
      {!r.is_sample && <Progress status={r.status} />}
      {r.status === "open" && applying.count > 0 && ( /* text-ok status code */
        <p className="text-sm font-medium text-ink/60">{fill(t.applicantCount, { n: applying.count })}</p>
      )}
      <div className="border-t border-line pt-5">
        <PanelAction r={r} isClient={isClient} isWorker={isWorker} applying={applying} />
      </div>
    </aside>
  );
}

/** Main-column work area: delivery form for the worker, revision form for the client. */
export function RequestWork({ r, isClient, isWorker }: { r: InfoRequest } & Role) {
  if (r.status === "claimed" && isWorker) {
    return (
      <ActionForm action={submitDelivery} className="card p-6">
        <Hidden id={r.id} />
        <p className="text-xl font-bold">{t.deliverTitle}</p>
        <p className="mb-4 mt-1 text-sm text-ink/55">{t.deliverHint}</p>
        <textarea
          name="content"
          required
          minLength={30}
          rows={16}
          defaultValue={r.delivery ?? ""}
          placeholder={t.deliverPlaceholder}
          className="field font-mono text-sm leading-relaxed"
        />
        <button className="btn-accent mt-4">{t.deliver}</button>
      </ActionForm>
    );
  }
  const left = MAX_REVISIONS - r.revisions;
  if (r.status === "delivered" && isClient && left > 0) {
    return (
      <ActionForm action={askRevision} className="card p-6">
        <Hidden id={r.id} />
        <p className="font-semibold">{t.reviseTitle}</p>
        <textarea name="note" required rows={3} placeholder={t.revisePlaceholder} className="field mt-3 text-sm" />
        <div className="mt-3 flex items-center gap-3">
          <button className="btn">{t.revise}</button>
          <span className="muted">{fill(t.revisionsLeft, { n: left })}</span>
        </div>
      </ActionForm>
    );
  }
  return null;
}

/** For the client while the request is open: who applied, and a button to pick each. */
export function ApplicantList({ r, applicants }: { r: InfoRequest; applicants: Applicant[] }) {
  if (r.status !== "open" || applicants.length === 0) return null;
  return (
    <section className="card p-6">
      <p className="text-xl font-bold">{t.pickTitle}</p>
      <p className="mt-1 text-sm text-ink/55">{t.pickLead}</p>
      <ul className="mt-5 divide-y divide-line">
        {applicants.map((a) => (
          <li key={a.id} className="flex items-start justify-between gap-4 py-4">
            <div className="min-w-0">
              <p className="font-semibold">
                {a.name}
                <span className="ml-2 text-sm font-normal text-ink/45">
                  {a.completed > 0 ? fill(t.finished, { n: a.completed }) : t.newcomer}
                </span>
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink/70">{a.note || t.noNote}</p>
            </div>
            <ActionForm action={pick} className="shrink-0">
              <Hidden id={r.id} />
              <input type="hidden" name="application" value={a.id} />
              <button className="btn">{t.pick}</button>
            </ActionForm>
          </li>
        ))}
      </ul>
    </section>
  );
}
