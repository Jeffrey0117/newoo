"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Send } from "lucide-react";
import type { ChatMessage } from "@/lib/chat-view";
import { MESSAGE_MAX } from "@/lib/rules";
import { postMessage } from "@/app/actions/requests";
import { openLogin } from "./letmeuse-client";
import { text as t } from "./chat-thread.text";

const POLL_MS = 5000;
const LOCALE = "zh-TW"; // text-ok locale code
const ZONE = "Asia/Taipei"; // text-ok time zone id
const stamp = new Intl.DateTimeFormat(LOCALE, {
  timeZone: ZONE,
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function merge(have: ChatMessage[], more: ChatMessage[]): ChatMessage[] {
  const known = new Set(have.map((m) => m.id));
  const fresh = more.filter((m) => !known.has(m.id));
  return fresh.length ? [...have, ...fresh] : have;
}

/**
 * The conversation on one request. Polls for new messages every few seconds while the tab is
 * visible; no sockets. `canPost` is false for admins reading along.
 */
export default function ChatThread({
  requestId,
  initial,
  open,
  canPost,
}: {
  requestId: string;
  initial: ChatMessage[];
  open: boolean;
  canPost: boolean;
}) {
  const [messages, setMessages] = useState(initial);
  const [isOpen, setOpen] = useState(open);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const lastAt = messages.length ? messages[messages.length - 1].at : "";

  const poll = useCallback(async () => {
    const res = await fetch(`/api/requests/${requestId}/messages?after=${encodeURIComponent(lastAt)}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { open: boolean; messages: ChatMessage[] };
    setOpen(data.open);
    setMessages((have) => merge(have, data.messages));
  }, [requestId, lastAt]);

  useEffect(() => {
    if (!isOpen) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") poll().catch(() => {});
    }, POLL_MS);
    return () => clearInterval(id);
  }, [poll, isOpen]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const send = async () => {
    const body = draft.trim();
    if (!body || busy) return;
    setBusy(true);
    setError("");
    const res = await postMessage(requestId, body).catch(() => ({ ok: false as const, error: t.failed }));
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      if ("login" in res && res.login) openLogin();
      return;
    }
    setDraft("");
    await poll().catch(() => {});
  };

  return (
    <section id="chat" className="card p-0">
      <div className="border-b border-line px-6 py-4">
        <p className="text-lg font-bold">{t.title}</p>
        <p className="mt-1 text-sm text-ink/50">{t.lead}</p>
      </div>
      <div ref={listRef} className="max-h-[480px] space-y-4 overflow-y-auto px-6 py-5">
        {messages.length === 0 && <p className="text-sm text-ink/45">{t.empty}</p>}
        {messages.map((m) => (
          <div key={m.id} className={`flex flex-col ${m.mine ? "items-end" : "items-start"}`}>
            <p className="mb-1 text-xs text-ink/40">
              {m.mine ? t.me : t.from[m.from]} · {stamp.format(new Date(m.at))}
            </p>
            <p
              className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed ${
                m.mine ? "rounded-br-md bg-ink text-white" : "rounded-bl-md bg-ink/[0.05] text-ink"
              }`}
            >
              {m.body}
            </p>
          </div>
        ))}
      </div>
      <div className="border-t border-line px-6 py-4">
        {!isOpen ? (
          <p className="text-sm text-ink/50">{t.closed}</p>
        ) : !canPost ? (
          <p className="text-sm text-ink/50">{t.readOnly}</p>
        ) : (
          <>
            <div className="flex items-end gap-2">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    send();
                  }
                }}
                rows={2}
                maxLength={MESSAGE_MAX}
                placeholder={t.placeholder}
                aria-label={t.title}
                className="field min-h-[52px] resize-y text-[15px]"
              />
              <button type="button" onClick={send} disabled={busy || !draft.trim()} className="btn h-[52px] shrink-0">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {busy ? t.sending : t.send}
              </button>
            </div>
            {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
            <p className="mt-2 text-xs text-ink/40">{t.offPlatform}</p>
          </>
        )}
      </div>
    </section>
  );
}
