"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const APP_ID = process.env.NEXT_PUBLIC_LETMEUSE_APP_ID || "";
const BASE = process.env.NEXT_PUBLIC_LETMEUSE_BASE_URL || "";
const COOKIE = "newoo_token";

type LetMeUse = {
  ready?: boolean;
  user?: unknown;
  getToken?: () => string | null;
  onAuthChange?: (cb: () => void) => () => void;
  onTokenRefresh?: (cb: (token: string) => void) => () => void;
};

function setCookie(token: string | null) {
  const secure = location.protocol === "https:" ? "; secure" : "";
  document.cookie = token
    ? `${COOKIE}=${token}; path=/; max-age=86400; samesite=lax${secure}`
    : `${COOKIE}=; path=/; max-age=0; samesite=lax${secure}`;
}

/** Loads the LetMeUse SDK and mirrors the login token into a cookie the server reads. */
export default function LetMeUseProvider() {
  const router = useRouter();

  useEffect(() => {
    if (!APP_ID || !BASE) return;
    const lm = () => (window as unknown as { letmeuse?: LetMeUse }).letmeuse;

    function sync() {
      const sdk = lm();
      if (!sdk) return;
      const token = sdk.getToken?.() ?? null;
      const had = document.cookie.includes(`${COOKIE}=`);
      setCookie(sdk.user && token ? token : null);
      const has = Boolean(sdk.user && token);
      if (had !== has) router.refresh();
    }

    if (!document.getElementById("letmeuse-sdk")) {
      const s = document.createElement("script");
      s.id = "letmeuse-sdk";
      s.src = `${BASE}/letmeuse.js`;
      s.async = true;
      s.setAttribute("data-app-id", APP_ID);
      s.setAttribute("data-theme", "light");
      s.setAttribute("data-accent", "#e2552b");
      s.setAttribute("data-locale", "zh");
      s.setAttribute("data-mode", "modal");
      document.body.appendChild(s);
    }

    let unsub: (() => void) | undefined;
    let unsubRefresh: (() => void) | undefined;
    const iv = setInterval(() => {
      const sdk = lm();
      if (!sdk) return;
      clearInterval(iv);
      if (sdk.ready) sync();
      unsub = sdk.onAuthChange?.(sync);
      // The SDK silently swaps the access token every few hours without an
      // auth-change event; keep the cookie in step or server actions go 401.
      unsubRefresh = sdk.onTokenRefresh?.((token) => setCookie(token));
    }, 300);

    return () => {
      clearInterval(iv);
      unsub?.();
      unsubRefresh?.();
    };
  }, [router]);

  return null;
}
