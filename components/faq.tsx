import { Plus } from "lucide-react";
import { text as t } from "./faq.text";

export default function Faq() {
  return (
    <section id="faq" className="wrap scroll-mt-20 pt-28">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr]">
        <div>
          <p className="eyebrow">{t.eyebrow}</p>
          <h2 className="h-section mt-3">{t.title}</h2>
        </div>
        <div className="divide-y divide-line border-y border-line">
          {t.items.map((item) => (
            <details key={item.q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold">
                {item.q}
                <Plus className="h-5 w-5 shrink-0 text-ink/40 transition group-open:rotate-45" />
              </summary>
              <p className="mt-3 leading-relaxed text-ink/60">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
