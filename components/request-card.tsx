import Link from "next/link";
import { BadgeCheck, Clock } from "lucide-react";
import { fill } from "pagetext-kit";
import type { InfoRequest } from "@/lib/requests";
import { creatorShare } from "@/lib/rules";
import CategoryIcon, { categoryLabel, dueLabel } from "./category-icon";
import StatusBadge from "./status-badge";
import Price from "./price";
import { timeAgo } from "./time-ago";
import { text as t } from "./request-card.text";

function Tag({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "good" | "sample" | "new" }) {
  const cls = {
    new: "bg-accent text-white",
    plain: "bg-ink/[0.04] text-ink/60",
    good: "bg-emerald-50 text-emerald-700",
    sample: "bg-amber-50 text-amber-700",
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${cls}`}>{children}</span>;
}

/** One request as a job-board row. */
export default function RequestCard({
  r,
  showStatus = false,
  unread = 0,
}: {
  r: InfoRequest;
  showStatus?: boolean;
  /** New messages in this request's conversation for the viewer. */
  unread?: number;
}) {
  const sample = Boolean(r.is_sample);
  return (
    <Link
      href={`/requests/${r.id}`}
      className="group flex gap-4 rounded-2xl border border-line bg-white p-4 transition hover:border-ink/25 hover:shadow-lift sm:p-5"
    >
      <CategoryIcon category={r.category} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-4">
          <p className="text-[17px] font-semibold leading-snug group-hover:text-accent-dark">{r.title}</p>
          <div className="shrink-0 text-right">
            <Price value={r.budget} className="text-xl" />
            {!showStatus && (
              <p className="mt-0.5 hidden text-xs text-ink/45 sm:block">{fill(t.earn, { n: creatorShare(r.budget) })}</p>
            )}
          </div>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink/50">
          <span>{categoryLabel(r.category)}</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {dueLabel(r.due_days)}
          </span>
          {!sample && <span>{timeAgo(r.created_at)}</span>}
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {showStatus && <StatusBadge status={r.status} />}
          {unread > 0 && <Tag tone="new">{fill(t.unread, { n: unread })}</Tag>}
          {sample && <Tag tone="sample">{t.sample}</Tag>}
          {!sample && r.paid_at && (
            <Tag tone="good">
              <BadgeCheck className="h-3.5 w-3.5" />
              {t.paid}
            </Tag>
          )}
          <Tag>{r.allow_resale ? t.resale : t.private}</Tag>
        </div>
      </div>
    </Link>
  );
}
