import Link from "next/link";
import { fill } from "pagetext-kit";
import type { InfoRequest } from "@/lib/requests";
import StatusBadge from "./status-badge";
import { text as t } from "./request-card.text";

export default function RequestCard({ r, showStatus = false }: { r: InfoRequest; showStatus?: boolean }) {
  return (
    <Link href={`/requests/${r.id}`} className="card flex items-start justify-between gap-4 transition hover:border-ink/30">
      <div className="min-w-0">
        <p className="font-medium leading-snug">{r.title}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {showStatus && <StatusBadge status={r.status} />}
          {r.allow_resale === 1 && <span className="muted text-xs">{t.resale}</span>}
        </div>
      </div>
      <span className="shrink-0 text-lg font-bold">{fill(t.price, { price: r.budget })}</span>
    </Link>
  );
}
