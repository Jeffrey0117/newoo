import { fill } from "pagetext-kit";
import { text as t } from "./time-ago.text";

export function timeAgo(iso: string, at: Date = new Date()): string {
  const mins = Math.floor((at.getTime() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return t.justNow;
  if (mins < 60) return fill(t.minutes, { n: mins });
  if (mins < 60 * 24) return fill(t.hours, { n: Math.floor(mins / 60) });
  return fill(t.days, { n: Math.floor(mins / 1440) });
}
