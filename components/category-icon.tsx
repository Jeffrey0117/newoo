import { Briefcase, Code2, GitCompare, GraduationCap, Palette, Search, Sparkles, Video } from "lucide-react";
import type { Category } from "@/lib/categories";
import { text as t } from "./category.text";

const ICONS = {
  video: Video,
  research: Search,
  compare: GitCompare,
  learning: GraduationCap,
  design: Palette,
  business: Briefcase,
  tech: Code2,
  other: Sparkles,
} as const;

export function categoryLabel(c: Category): string {
  return t.labels[c] ?? t.labels.other;
}

export function dueLabel(d: number): string {
  return t.due[d as keyof typeof t.due] ?? t.due[0];
}

/** Rounded square with the category's icon, like a company logo on a job board. */
export default function CategoryIcon({ category, size = "md" }: { category: Category; size?: "sm" | "md" | "lg" }) {
  const Icon = ICONS[category] ?? Sparkles;
  const box = { sm: "h-9 w-9 rounded-lg", md: "h-12 w-12 rounded-xl", lg: "h-16 w-16 rounded-2xl" }[size];
  const icon = { sm: "h-4 w-4", md: "h-5 w-5", lg: "h-7 w-7" }[size];
  return (
    <span className={`grid shrink-0 place-items-center border border-line bg-paper text-ink/70 ${box}`}>
      <Icon className={icon} />
    </span>
  );
}
