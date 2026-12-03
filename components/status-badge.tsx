import type { RequestStatus } from "@/lib/requests";
import { text as t } from "./status-badge.text";

const tone: Record<RequestStatus, string> = {
  unpaid: "bg-ink/5 text-ink/50",
  open: "bg-accent-soft text-accent-dark",
  claimed: "bg-sky-50 text-sky-700",
  delivered: "bg-amber-50 text-amber-700",
  completed: "bg-emerald-50 text-emerald-700",
  cancelled: "bg-ink/5 text-ink/40",
  refunded: "bg-ink/5 text-ink/40",
};

export default function StatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${tone[status]}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {t[status]}
    </span>
  );
}
