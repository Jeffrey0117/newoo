import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import AuthButton from "./auth-button";
import { text as t } from "./site-header.text";

export default async function SiteHeader() {
  const user = await getCurrentUser();
  return (
    <header className="mx-auto flex max-w-4xl items-center justify-between px-5 py-5">
      <Link href="/" className="text-2xl font-black tracking-tight">
        newoo<span className="text-accent">.</span> {/* text-ok */}
      </Link>
      <nav className="flex items-center gap-1 text-sm sm:gap-2">
        <Link href="/requests" className="rounded-full px-3 py-2 text-ink/70 hover:text-ink">
          {t.board}
        </Link>
        <Link href="/shop" className="rounded-full px-3 py-2 text-ink/70 hover:text-ink">
          {t.shop}
        </Link>
        {user && (
          <Link href="/me" className="rounded-full px-3 py-2 text-ink/70 hover:text-ink">
            {t.me}
          </Link>
        )}
        {user?.isAdmin && (
          <Link href="/admin" className="rounded-full px-3 py-2 text-ink/70 hover:text-ink">
            {t.admin}
          </Link>
        )}
        <AuthButton loggedIn={Boolean(user)} />
      </nav>
    </header>
  );
}
