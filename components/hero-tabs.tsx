"use client";

import { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import PostForm from "./post-form";
import { text as t } from "./hero-tabs.text";

type Tab = "post" | "find";

/** Job-board style hero box: post a request, or search the wall. */
export default function HeroTabs() {
  const [tab, setTab] = useState<Tab>("post");
  return (
    <div>
      <div className="mb-3 flex justify-center gap-1">
        {(Object.keys(t.tabs) as Tab[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`rounded-full px-5 py-2 text-[15px] font-semibold transition ${
              tab === k ? "bg-ink text-white" : "text-ink/55 hover:bg-ink/5 hover:text-ink"
            }`}
          >
            {t.tabs[k]}
          </button>
        ))}
      </div>
      {tab === "post" ? (
        <PostForm />
      ) : (
        <div>
          <form action="/requests" className="flex gap-2 rounded-[28px] border border-line bg-white p-2 shadow-lift">
            <div className="flex flex-1 items-center gap-3 px-4">
              <Search className="h-5 w-5 shrink-0 text-ink/35" />
              <input
                name="q"
                autoFocus
                placeholder={t.searchPlaceholder}
                className="w-full bg-transparent py-3 text-lg outline-none placeholder:text-ink/30"
              />
            </div>
            <button className="btn-accent shrink-0">{t.search}</button>
          </form>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm">
            <span className="text-ink/40">{t.hot}</span>
            {t.hotWords.map((w) => (
              <Link
                key={w}
                href={`/requests?q=${encodeURIComponent(w)}`}
                className="rounded-full border border-line bg-white px-3 py-1 text-ink/60 transition hover:border-ink/30 hover:text-ink"
              >
                {w}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
