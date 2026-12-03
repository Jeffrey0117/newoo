/** Request categories (keys only; labels live in components/category.text.ts). */
export const CATEGORIES = ["video", "research", "compare", "learning", "design", "business", "tech", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

export function isCategory(v: unknown): v is Category {
  return typeof v === "string" && (CATEGORIES as readonly string[]).includes(v);
}

/** Turnaround the client wishes for, in days. 0 means no rush. */
export const DUE_OPTIONS = [1, 3, 7, 0] as const;
export type DueDays = (typeof DUE_OPTIONS)[number];

export function isDueDays(v: unknown): v is DueDays {
  return (DUE_OPTIONS as readonly number[]).includes(Number(v)) && Number.isInteger(v);
}
