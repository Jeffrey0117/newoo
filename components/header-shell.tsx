"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, Plus, Shield, User, X } from "lucide-react";
import Logo from "./logo";
import { logout, openLogin } from "./letmeuse-client";
import { text as t } from "./site-header.text";

type HeaderUser = { name: string; isAdmin: boolean } | null;

/** Links that lead to the material; hidden while it is not on sale. */
const MATERIAL_LINKS = new Set(["/material", "/affiliate"]);

/** Sticky header that firms up once you scroll; drawer menu on phones. */
export default function HeaderShell({ user, materialLive }: { user: HeaderUser; materialLive: boolean }) {
  const nav = t.nav.filter((item) => materialLive || !MATERIAL_LINKS.has(item.href));
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  const initial = user?.name?.trim()?.[0]?.toUpperCase() ?? "";

  return (
    <header
      className={`sticky top-0 z-50 transition-colors ${
        scrolled || open ? "border-b border-line bg-paper/85 backdrop-blur-md" : "border-b border-transparent"
      }`}
    >
      <div className="wrap flex h-16 items-center justify-between">
        <Logo />

        <nav className="hidden items-center gap-1 md:flex">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-full px-3.5 py-2 text-[15px] font-medium transition hover:text-ink ${
                pathname === item.href ? "text-ink" : "text-ink/55"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              {user.isAdmin && (
                <Link href="/admin" className="rounded-full p-2 text-ink/50 hover:text-ink" title={t.admin}>
                  <Shield className="h-[18px] w-[18px]" />
                </Link>
              )}
              <Link href="/me" className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-medium hover:bg-ink/5">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent-dark">
                  {initial}
                </span>
                {t.me}
              </Link>
              <button onClick={logout} className="rounded-full p-2 text-ink/40 hover:text-ink" title={t.logout}>
                <LogOut className="h-[18px] w-[18px]" />
              </button>
            </>
          ) : (
            <button onClick={openLogin} className="rounded-full px-3.5 py-2 text-[15px] font-medium text-ink/70 hover:text-ink">
              {t.login}
            </button>
          )}
          <Link href="/#post" className="btn ml-1">
            <Plus className="h-4 w-4" />
            {t.post}
          </Link>
        </div>

        <button
          onClick={() => setOpen((v) => !v)}
          className="rounded-full p-2 md:hidden"
          aria-label={open ? t.close : t.menu}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <div className="wrap flex flex-col gap-1 pb-6 md:hidden">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-xl px-3 py-3 text-base font-medium hover:bg-ink/5">
              {item.label}
            </Link>
          ))}
          <div className="my-2 border-t border-line" />
          {user ? (
            <>
              <Link href="/me" className="flex items-center gap-3 rounded-xl px-3 py-3 font-medium hover:bg-ink/5">
                <User className="h-5 w-5 text-ink/50" />
                {t.me}
              </Link>
              {user.isAdmin && (
                <Link href="/admin" className="flex items-center gap-3 rounded-xl px-3 py-3 font-medium hover:bg-ink/5">
                  <Shield className="h-5 w-5 text-ink/50" />
                  {t.admin}
                </Link>
              )}
              <button onClick={logout} className="flex items-center gap-3 rounded-xl px-3 py-3 text-left font-medium text-ink/60 hover:bg-ink/5">
                <LogOut className="h-5 w-5" />
                {t.logout}
              </button>
            </>
          ) : (
            <button onClick={openLogin} className="btn-ghost w-full py-3">
              {t.login}
            </button>
          )}
          <Link href="/#post" className="btn mt-2 w-full py-3">
            <Plus className="h-4 w-4" />
            {t.post}
          </Link>
        </div>
      )}
    </header>
  );
}
