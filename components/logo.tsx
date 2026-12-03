// text-ok-file: the wordmark is the brand, not copy.
import Link from "next/link";

/** Brand mark + wordmark. The wordmark is a trademark, not copy. */
export default function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <Link href="/" className="group inline-flex items-center gap-2" aria-label="newoo">
      <span
        className={`grid h-8 w-8 place-items-center rounded-[10px] text-[17px] font-black leading-none transition group-hover:rotate-[-6deg] ${
          inverted ? "bg-white text-ink" : "bg-ink text-white"
        }`}
      >
        n{/* text-ok brand */}
      </span>
      <span className={`text-[22px] font-black tracking-tight ${inverted ? "text-white" : "text-ink"}`}>
        newoo<span className="text-accent">.</span>
        {/* text-ok brand */}
      </span>
    </Link>
  );
}
