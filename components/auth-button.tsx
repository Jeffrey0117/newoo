"use client";

import { openLogin, logout } from "./letmeuse-client";
import { text as t } from "./auth-button.text";

export default function AuthButton({ loggedIn }: { loggedIn: boolean }) {
  if (loggedIn) {
    return (
      <button onClick={logout} className="rounded-full px-3 py-2 text-ink/50 hover:text-ink">
        {t.logout}
      </button>
    );
  }
  return (
    <button onClick={openLogin} className="btn ml-1 px-4 py-2">
      {t.login}
    </button>
  );
}
