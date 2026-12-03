/** Standard top of an inner page. All strings come from the page's own text file. */
export default function PageHead({
  eyebrow,
  title,
  lead,
  children,
}: {
  eyebrow?: string;
  title: string;
  lead?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-6 border-b border-line pb-10 pt-12 sm:flex-row sm:items-end sm:justify-between sm:pt-16">
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">{title}</h1>
        {lead && <p className="mt-4 text-lg leading-relaxed text-ink/60">{lead}</p>}
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </div>
  );
}
