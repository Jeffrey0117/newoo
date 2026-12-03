import { linkify } from "@/lib/format";

/** Renders text people wrote: keeps line breaks, turns URLs into links, never interprets HTML. */
export default function UserText({ value, className }: { value: string; className?: string }) {
  return (
    <div className={`whitespace-pre-wrap break-words leading-relaxed ${className ?? ""}`}>
      {linkify(value).map((s, i) =>
        s.kind === "link" ? (
          <a key={i} href={s.value} target="_blank" rel="noopener noreferrer nofollow" className="text-accent-dark underline">
            {s.value}
          </a>
        ) : (
          <span key={i}>{s.value}</span>
        )
      )}
    </div>
  );
}
