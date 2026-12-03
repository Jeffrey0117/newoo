import { Check, Minus } from "lucide-react";
import { text as t } from "./compare.text";

export default function Compare() {
  return (
    <section className="wrap pt-28">
      <p className="eyebrow">{t.eyebrow}</p>
      <h2 className="mt-3 max-w-3xl text-3xl font-black leading-tight tracking-tight sm:text-4xl">
        {t.title} <span className="text-accent">{t.titleAccent}</span>
      </h2>
      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-line p-7">
          <p className="font-semibold text-ink/50">{t.them.name}</p>
          <ul className="mt-5 space-y-4">
            {t.them.points.map((p) => (
              <li key={p} className="flex items-start gap-3 text-ink/55">
                <Minus className="mt-0.5 h-5 w-5 shrink-0 text-ink/30" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-ink bg-ink p-7 text-white shadow-lift">
          <p className="text-lg font-black">{t.us.name}</p>
          <ul className="mt-5 space-y-4">
            {t.us.points.map((p) => (
              <li key={p} className="flex items-start gap-3">
                <Check className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
