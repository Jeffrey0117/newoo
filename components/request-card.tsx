import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { fill } from "pagetext-kit";
import type { InfoRequest } from "@/lib/requests";
import { formatDate } from "@/lib/format";
import StatusBadge from "./status-badge";
import Price from "./price";
import { text as t } from "./request-card.text";

export default function RequestCard({ r, showStatus = false }: { r: InfoRequest; showStatus?: boolean }) {
  return (
    <Link
      href={`/requests/${r.id}`}
      className="card group flex items-start justify-between gap-5 transition hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-lift"
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink/45">
          {showStatus && <StatusBadge status={r.status} />}
          <span>{fill(t.posted, { date: formatDate(r.created_at) })}</span>
          <span aria-hidden>·</span>
          <span>{r.allow_resale ? t.resale : t.private}</span>
        </div>
        <p className="mt-2 text-[17px] font-semibold leading-snug">{r.title}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-3">
        <Price value={r.budget} className="text-xl" />
        <ArrowUpRight className="h-4 w-4 text-ink/25 transition group-hover:text-accent" />
      </div>
    </Link>
  );
}
