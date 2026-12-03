import { fill } from "pagetext-kit";
import { text as t } from "./page.text";

export const dynamic = "force-dynamic";

export default function TermsPage() {
  const email = process.env.NEWOO_SUPPORT_EMAIL || "";
  const sections = email ? [...t.sections, { h: t.contact.h, p: fill(t.contact.p, { email }) }] : t.sections;
  return (
    <article className="max-w-2xl space-y-8 pt-8">
      <h1 className="text-3xl font-black">{t.title}</h1>
      {sections.map((s) => (
        <section key={s.h}>
          <h2 className="text-lg font-bold">{s.h}</h2>
          <p className="mt-2 leading-relaxed text-ink/75">{s.p}</p>
        </section>
      ))}
    </article>
  );
}
