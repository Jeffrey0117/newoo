import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export function GET() {
  const row = getDb().prepare("SELECT COUNT(*) AS n FROM requests WHERE status = 'open'").get() as { n: number };
  return NextResponse.json({ ok: true, open: Number(row.n) });
}
