import { ArrowUpRight, Building2, GitCompare, Languages, LayoutTemplate, Quote, Smile, Sparkles, Video } from "lucide-react";
import { fill } from "pagetext-kit";
import PrefillButton from "./prefill-button";
import { text as t } from "./examples.text";

const ICONS = {
  video: Video,
  smile: Smile,
  quote: Quote,
  layout: LayoutTemplate,
  building: Building2,
  git: GitCompare,
  languages: Languages,
  sparkles: Sparkles,
} as const;

export default function Examples() {
  return (
    <section id="examples" className="wrap scroll-mt-20 pt-28">
      <div className="max-w-2xl">
        <p className="eyebrow">{t.eyebrow}</p>
        <h2 className="h-section mt-3">{t.title}</h2>
        <p className="mt-4 text-lg leading-relaxed text-ink/60">{t.lead}</p>
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {t.items.map((item) => {
          const Icon = ICONS[item.icon];
          return (
            <PrefillButton
              key={item.title}
              prefill={{ title: item.title, budget: item.budget }}
              className="card group flex flex-col p-5 text-left transition hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-lift"
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent-soft text-accent-dark">
                <Icon className="h-5 w-5" />
              </span>
              <p className="mt-4 text-xs font-medium text-ink/45">{item.who}</p>
              <p className="mt-1.5 font-semibold leading-snug">{item.title}</p>
              <div className="mt-auto flex items-center justify-between pt-5 text-sm">
                <span className="font-bold tabular-nums">{fill(t.price, { price: item.budget })}</span>
                <span className="inline-flex items-center gap-0.5 text-ink/40 transition group-hover:text-accent-dark">
                  {t.use}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </PrefillButton>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-ink/35">{t.note}</p>
    </section>
  );
}
