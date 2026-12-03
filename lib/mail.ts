import { escapeHtml } from "./format";

/**
 * Fire-and-forget notice through the shared mailer service. Silent when
 * MAILER_URL is unset, so dev copies never mail real people.
 */
export function notify(to: string, subject: string, body: string, link: string): void {
  const base = (process.env.MAILER_URL || "").replace(/\/+$/, "");
  if (!base || !to) return;
  const site = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "");
  const html = `<div style="font-family:system-ui,'Noto Sans TC',sans-serif;max-width:520px;margin:auto;padding:24px;color:#16130f">
<p style="font-size:20px;font-weight:700;margin:0 0 16px">newoo.</p>
<p style="font-size:15px;line-height:1.7">${escapeHtml(body)}</p>
<p><a href="${escapeHtml(site + link)}" style="display:inline-block;background:#16130f;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none">${escapeHtml(subject)}</a></p>
</div>`;
  fetch(`${base}/api/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ to, subject: `newoo｜${subject}`, html }),
  }).catch((e: Error) => console.error("[mail] send failed:", e.message));
}
