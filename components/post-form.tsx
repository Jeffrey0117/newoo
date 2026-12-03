"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Plus } from "lucide-react";
import ActionForm from "./action-form";
import { postRequest } from "@/app/actions/requests";
import { text as t } from "./post-form.text";

const QUICK_BUDGETS = [99, 199, 299, 499];
export const PREFILL_EVENT = "newoo:prefill";
export type Prefill = { title: string; budget?: number };

/** The home-page composer: one sentence, a budget, send. */
export default function PostForm() {
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const [budget, setBudget] = useState(99);
  const [showDetail, setShowDetail] = useState(false);
  const [resale, setResale] = useState(true);

  function fillTitle(value: string) {
    const el = titleRef.current;
    if (!el) return;
    el.value = value;
    el.focus();
    el.setSelectionRange(value.length, value.length);
  }

  useEffect(() => {
    const onPrefill = (e: Event) => {
      const d = (e as CustomEvent<Prefill>).detail;
      fillTitle(d.title);
      if (d.budget) setBudget(d.budget);
      document.getElementById("post")?.scrollIntoView({ behavior: "smooth", block: "center" });
    };
    window.addEventListener(PREFILL_EVENT, onPrefill);
    return () => window.removeEventListener(PREFILL_EVENT, onPrefill);
  }, []);

  return (
    <div id="post" className="scroll-mt-28">
      <ActionForm action={postRequest} className="rounded-[28px] border border-line bg-white p-2 shadow-lift">
        <div className="px-4 pb-2 pt-4 sm:px-5">
          <textarea
            ref={titleRef}
            name="title"
            required
            minLength={6}
            maxLength={120}
            rows={2}
            placeholder={t.placeholder}
            className="w-full resize-none bg-transparent text-lg leading-relaxed outline-none placeholder:text-ink/30 sm:text-xl"
          />
          {showDetail ? (
            <textarea
              name="detail"
              rows={3}
              maxLength={3000}
              placeholder={t.detailPlaceholder}
              autoFocus
              className="mt-1 w-full resize-none border-t border-line bg-transparent pt-3 text-[15px] leading-relaxed outline-none placeholder:text-ink/30"
            />
          ) : (
            <button
              type="button"
              onClick={() => setShowDetail(true)}
              className="inline-flex items-center gap-1 text-sm text-ink/40 transition hover:text-ink"
            >
              <Plus className="h-3.5 w-3.5" />
              {t.detailToggle}
            </button>
          )}
        </div>

        <div className="flex flex-col gap-3 rounded-[22px] bg-paper p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="pl-1 text-sm font-medium text-ink/50">{t.budget}</span>
            <div className="flex rounded-full border border-line bg-white p-0.5">
              {QUICK_BUDGETS.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBudget(b)}
                  className={`rounded-full px-3 py-1.5 text-sm font-semibold tabular-nums transition ${
                    budget === b ? "bg-ink text-white" : "text-ink/55 hover:text-ink"
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
            <input
              name="budget"
              type="number"
              min={99}
              max={30000}
              step={1}
              required
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              aria-label={t.custom}
              className="w-24 rounded-full border border-line bg-white px-3 py-1.5 text-sm font-semibold tabular-nums outline-none focus:border-ink/40"
            />
            <label className="ml-1 flex cursor-pointer items-center gap-2 text-sm text-ink/60" title={t.resaleTip}>
              <input type="checkbox" name="allowResale" checked={resale} onChange={(e) => setResale(e.target.checked)} className="peer sr-only" />
              <span className="relative h-5 w-9 rounded-full bg-ink/15 transition peer-checked:bg-accent after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-4" />
              {t.resale}
            </label>
          </div>
          <button type="submit" className="btn-accent shrink-0 py-2.5">
            {t.submit}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </ActionForm>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm">
        <span className="text-ink/40">{t.tryLabel}</span>
        {t.starters.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => fillTitle(s.replace(/…+$/, ""))}
            className="rounded-full border border-line bg-white px-3 py-1 text-ink/60 transition hover:border-ink/30 hover:text-ink"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
