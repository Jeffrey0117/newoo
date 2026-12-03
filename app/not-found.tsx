import Link from "next/link";
import { text as t } from "./not-found.text";

export default function NotFound() {
  return (
    <div className="wrap flex flex-col items-center py-32 text-center">
      <p className="text-7xl font-black text-ink/10">404{/* text-ok */}</p>
      <h1 className="mt-4 text-3xl font-black">{t.title}</h1>
      <p className="mt-3 text-ink/55">{t.lead}</p>
      <Link href="/" className="btn mt-8">
        {t.home}
      </Link>
    </div>
  );
}
