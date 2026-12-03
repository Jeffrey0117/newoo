import type { Metadata } from "next";
import { fill } from "pagetext-kit";
import PageHead from "@/components/page-head";
import { text as t } from "./page.text";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: t.title };

export default function TermsPage() {
  const email = process.env.NEWOO_SUPPORT_EMAIL || "";
  const sections = email ? [...t.sections, { h: t.contact.h, p: fill(t.contact.p, { email }) }] : t.sections;
  return (
    <div className="wrap">
      <PageHead eyebrow={t.eyebrow} title={t.title} lead={t.lead} />
      <div className="mt-10 max-w-3xl space-y-10">
        {sections.map((s, i) => (
          <section key={s.h} className="grid gap-2 sm:grid-cols-[3rem_1fr]">
            <span className="text-sm font-bold tabular-nums text-accent">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <h2 className="text-xl font-bold">{s.h}</h2>
              <p className="mt-3 leading-relaxed text-ink/65">{s.p}</p>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
