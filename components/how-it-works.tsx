import { Inbox, PackageCheck, PenLine, Search } from "lucide-react";
import { text as t } from "./how-it-works.text";

const ICONS = [PenLine, Search, PackageCheck, Inbox];

export default function HowItWorks() {
  return (
    <section id="how" className="wrap scroll-mt-20 pt-28">
      <p className="eyebrow">{t.eyebrow}</p>
      <h2 className="h-section mt-3">{t.title}</h2>
      <ol className="relative mt-12 grid gap-8 md:grid-cols-4 md:gap-6">
        <span aria-hidden className="absolute left-0 right-0 top-6 hidden h-px bg-line md:block" />
        {t.steps.map((s, i) => {
          const Icon = ICONS[i];
          return (
            <li key={s.title} className="relative">
              <span className="relative grid h-12 w-12 place-items-center rounded-2xl border border-line bg-white shadow-card">
                <Icon className="h-5 w-5" />
                <span className="absolute -right-2 -top-2 grid h-5 w-5 place-items-center rounded-full bg-accent text-[11px] font-bold text-white">
                  {i + 1}
                </span>
              </span>
              <p className="mt-5 text-lg font-bold">{s.title}</p>
              <p className="mt-2 leading-relaxed text-ink/60">{s.body}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
