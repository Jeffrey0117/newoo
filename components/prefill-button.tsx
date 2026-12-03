"use client";

import { PREFILL_EVENT, type Prefill } from "./post-form";

/** A card-sized button that drops an example request into the home composer. */
export default function PrefillButton({
  prefill,
  className,
  children,
}: {
  prefill: Prefill;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent<Prefill>(PREFILL_EVENT, { detail: prefill }))}
      className={className}
    >
      {children}
    </button>
  );
}
