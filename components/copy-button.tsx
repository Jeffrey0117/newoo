"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { text as t } from "./copy-button.text";

/** Copies `value` to the clipboard and says so for two seconds. */
export default function CopyButton({ value, className = "btn-ghost py-1 text-xs" }: { value: string; className?: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setDone(true);
    setTimeout(() => setDone(false), 2000);
  };
  return (
    <button type="button" onClick={copy} className={`inline-flex items-center gap-1.5 ${className}`}>
      {done ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {done ? t.copied : t.copy}
    </button>
  );
}
