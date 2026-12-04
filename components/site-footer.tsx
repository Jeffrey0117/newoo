import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { fill } from "pagetext-kit";
import Logo from "./logo";
import { text as t } from "./site-footer.text";
import { loadOwnerCardHtml } from "@/lib/owner-card";

export default async function SiteFooter() {
  // 站長卡:伺服器端渲染進 HTML(爬蟲看得到),清單來自作品站的 brand.json
  const ownerCardHtml = await loadOwnerCardHtml();
  return (
    <footer className="mt-24 border-t border-line">
      {ownerCardHtml && (
        <div className="newoo-owner-wrap wrap pt-14">
          <div className="max-w-sm" dangerouslySetInnerHTML={{ __html: ownerCardHtml }} />
        </div>
      )}
      <div className="wrap grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink/55">{t.tagline}</p>
        </div>
        {t.columns.map((col) => (
          <div key={col.title}>
            <p className="text-sm font-semibold">{col.title}</p>
            <ul className="mt-4 space-y-3">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-ink/55 transition hover:text-ink">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="wrap flex flex-col gap-3 border-t border-line py-6 text-xs text-ink/45 sm:flex-row sm:items-center sm:justify-between">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5" />
          {t.payment}
        </span>
        <span>{fill(t.copyright, { year: new Date().getFullYear() })}</span>
      </div>
    </footer>
  );
}
