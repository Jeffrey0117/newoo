/** NT$ amount with the currency set small. */
export default function Price({ value, className = "" }: { value: number; className?: string }) {
  return (
    <span className={`font-black tabular-nums tracking-tight ${className}`}>
      {/* text-ok currency symbol */}
      <span className="mr-0.5 text-[0.6em] font-semibold text-ink/45">NT$</span>
      {value.toLocaleString("en-US")}
    </span>
  );
}
