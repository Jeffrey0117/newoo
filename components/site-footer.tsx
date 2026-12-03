import Link from "next/link";
import { text as t } from "./site-footer.text";

export default function SiteFooter() {
  return (
    <footer className="mx-auto flex max-w-4xl flex-col gap-2 border-t border-ink/10 px-5 py-8 text-sm text-ink/50 sm:flex-row sm:justify-between">
      <span>{t.line}</span>
      <Link href="/terms" className="hover:text-ink">
        {t.terms}
      </Link>
    </footer>
  );
}
