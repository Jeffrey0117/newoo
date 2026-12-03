import Link from "next/link";
import { getDb } from "@/lib/db";
import { listOpen } from "@/lib/requests";
import RequestCard from "@/components/request-card";
import { text as t } from "./page.text";

export const dynamic = "force-dynamic";

export default function RequestsPage() {
  const open = listOpen(getDb(), 200);
  return (
    <section className="pt-8">
      <h1 className="text-3xl font-black">{t.title}</h1>
      <p className="mt-2 max-w-2xl text-ink/70">{t.lead}</p>
      <div className="mt-8 grid gap-3">
        {open.length === 0 ? <p className="muted">{t.empty}</p> : open.map((r) => <RequestCard key={r.id} r={r} />)}
      </div>
      <Link href="/" className="btn-ghost mt-8">
        {t.post}
      </Link>
    </section>
  );
}
