import type { Metadata } from "next";
import Link from "next/link";
import { Inbox, Plus } from "lucide-react";
import { fill } from "pagetext-kit";
import { getDb } from "@/lib/db";
import { listOpen } from "@/lib/requests";
import RequestCard from "@/components/request-card";
import PageHead from "@/components/page-head";
import { text as t } from "./page.text";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: t.eyebrow };

export default function RequestsPage() {
  const open = listOpen(getDb(), 200);
  return (
    <div className="wrap">
      <PageHead eyebrow={t.eyebrow} title={t.title} lead={t.lead}>
        <Link href="/#post" className="btn">
          <Plus className="h-4 w-4" />
          {t.post}
        </Link>
      </PageHead>
      {open.length === 0 ? (
        <div className="mt-10 flex flex-col items-center rounded-3xl border border-dashed border-line py-20 text-center">
          <Inbox className="h-8 w-8 text-ink/25" />
          <p className="mt-4 text-ink/55">{t.empty}</p>
          <Link href="/#post" className="btn-ghost mt-5">
            {t.emptyCta}
          </Link>
        </div>
      ) : (
        <>
          <p className="mt-8 text-sm font-medium text-ink/50">{fill(t.count, { n: open.length })}</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {open.map((r) => (
              <RequestCard key={r.id} r={r} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
