import type { RequestStatus } from "@/lib/requests";
import { text as t } from "./status-badge.text";

const tone: Record<RequestStatus, string> = {
  unpaid: "bg-ink/5 text-ink/50",
  open: "bg-accent/10 text-accent-dark",
  claimed: "bg-ink/5 text-ink/70",
  delivered: "bg-ink text-white",
  completed: "bg-ink/5 text-ink/50",
  cancelled: "bg-ink/5 text-ink/40",
  refunded: "bg-ink/5 text-ink/40",
};

export default function StatusBadge({ status }: { status: RequestStatus }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${tone[status]}`}>{t[status]}</span>;
}
