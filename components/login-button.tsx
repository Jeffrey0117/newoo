"use client";

import { openLogin } from "./letmeuse-client";

/** Opens the LetMeUse login box. The label comes from the caller's text file. */
export default function LoginButton({ label, className = "btn" }: { label: string; className?: string }) {
  return (
    <button onClick={openLogin} className={className}>
      {label}
    </button>
  );
}
