import { fill } from "pagetext-kit";
import type { InfoRequest } from "@/lib/requests";
import { MAX_REVISIONS } from "@/lib/rules";
import ActionForm from "./action-form";
import { accept, askRevision, cancelRequest, claim, payRequest, release, submitDelivery } from "@/app/actions/requests";
import { text as t } from "./request-actions.text";

function Hidden({ id }: { id: string }) {
  return <input type="hidden" name="id" value={id} />;
}

/** What the current viewer can do with this request, by status and role. */
export default function RequestActions({
  r,
  isClient,
  isWorker,
}: {
  r: InfoRequest;
  isClient: boolean;
  isWorker: boolean;
  loggedIn: boolean;
}) {
  switch (r.status) {
    case "unpaid":
      if (!isClient) return null;
      return (
        <div className="flex flex-wrap items-center gap-3">
          <ActionForm action={payRequest}>
            <Hidden id={r.id} />
            <button className="btn-accent">{fill(t.pay, { price: r.budget })}</button>
          </ActionForm>
          <ActionForm action={cancelRequest}>
            <Hidden id={r.id} />
            <button className="btn-ghost">{t.cancel}</button>
          </ActionForm>
        </div>
      );

    case "open":
      if (isClient) return <p className="muted">{`${t.ownOpen}${t.waitingClaim}`}</p>;
      return (
        <ActionForm action={claim}>
          <Hidden id={r.id} />
          <button className="btn-accent">{t.claim}</button>
          <p className="muted mt-2">{t.claimHint}</p>
        </ActionForm>
      );

    case "claimed":
      if (isWorker) return <DeliverForm r={r} />;
      return <p className="muted">{isClient ? t.inProgressClient : t.takenOther}</p>;

    case "delivered":
      if (isClient) return <ReviewForms r={r} />;
      return <p className="muted">{isWorker ? t.waitingAccept : t.takenOther}</p>;

    case "completed":
      return <p className="muted">{t.completed}</p>;

    case "refunded":
      return <p className="muted">{t.refunded}</p>;

    default:
      return null;
  }
}

function DeliverForm({ r }: { r: InfoRequest }) {
  return (
    <div className="space-y-4">
      <ActionForm action={submitDelivery} className="card">
        <Hidden id={r.id} />
        <p className="text-lg font-bold">{t.deliverTitle}</p>
        <p className="muted mb-3 mt-1">{t.deliverHint}</p>
        <textarea
          name="content"
          required
          minLength={30}
          rows={14}
          defaultValue={r.delivery ?? ""}
          placeholder={t.deliverPlaceholder}
          className="field font-mono text-sm"
        />
        <button className="btn-accent mt-4">{t.deliver}</button>
      </ActionForm>
      <ActionForm action={release}>
        <Hidden id={r.id} />
        <button className="btn-ghost">{t.release}</button>
      </ActionForm>
    </div>
  );
}

function ReviewForms({ r }: { r: InfoRequest }) {
  const left = MAX_REVISIONS - r.revisions;
  return (
    <div className="space-y-6">
      <ActionForm action={accept}>
        <Hidden id={r.id} />
        <button className="btn-accent">{t.accept}</button>
        <p className="muted mt-2">{t.acceptHint}</p>
      </ActionForm>
      {left > 0 && (
        <ActionForm action={askRevision} className="card">
          <Hidden id={r.id} />
          <p className="font-semibold">{t.reviseTitle}</p>
          <textarea name="note" required rows={3} placeholder={t.revisePlaceholder} className="field mt-3 text-sm" />
          <div className="mt-3 flex items-center gap-3">
            <button className="btn">{t.revise}</button>
            <span className="muted">{fill(t.revisionsLeft, { n: left })}</span>
          </div>
        </ActionForm>
      )}
    </div>
  );
}
