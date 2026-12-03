"use client";

import { useRef, useState } from "react";
import ActionForm from "./action-form";
import { postRequest } from "@/app/actions/requests";
import { text as t } from "./post-form.text";

const QUICK_BUDGETS = [99, 199, 299, 499];

export default function PostForm() {
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const [budget, setBudget] = useState(99);

  function start(prefix: string) {
    const el = titleRef.current;
    if (!el) return;
    el.value = prefix.replace(/…+$/, "");
    el.focus();
  }

  return (
    <ActionForm action={postRequest} className="card p-4 sm:p-6">
      <div className="mb-3 flex flex-wrap gap-2">
        {t.starters.map((s) => (
          <button key={s} type="button" onClick={() => start(s)} className="btn-ghost py-1.5 text-xs">
            {s}
          </button>
        ))}
      </div>
      <textarea
        ref={titleRef}
        name="title"
        required
        minLength={6}
        maxLength={120}
        rows={2}
        placeholder={t.placeholder}
        className="field resize-none text-lg"
      />
      <textarea name="detail" rows={2} maxLength={3000} placeholder={t.detailPlaceholder} className="field mt-3 text-sm" />

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="label">{t.budget}</span>
          <div className="flex items-center gap-2">
            <span className="text-ink/50">{t.budgetUnit}</span>
            <input
              name="budget"
              type="number"
              min={99}
              max={30000}
              step={1}
              required
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="field w-28 py-2"
            />
          </div>
        </label>
        <div className="flex gap-1.5 pb-1">
          {QUICK_BUDGETS.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBudget(b)}
              className={`rounded-full px-3 py-1.5 text-sm ${budget === b ? "bg-ink text-white" : "text-ink/60 hover:text-ink"}`}
            >
              {b}
            </button>
          ))}
        </div>
      </div>
      <p className="muted mt-2">{t.budgetHint}</p>

      <label className="mt-4 flex cursor-pointer items-start gap-3">
        <input type="checkbox" name="allowResale" defaultChecked className="mt-1 h-4 w-4 accent-[#e2552b]" />
        <span>
          <span className="text-sm font-medium">{t.resale}</span>
          <span className="muted block">{t.resaleHint}</span>
        </span>
      </label>

      <button type="submit" className="btn-accent mt-5 w-full sm:w-auto">
        {t.submit}
      </button>
    </ActionForm>
  );
}
