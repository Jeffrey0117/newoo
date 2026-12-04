import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getRequest } from "@/lib/requests";
import { canReadThread, listThread, markSeen, threadOpen } from "@/lib/messages";
import { toChatMessages } from "@/lib/chat-view";

export const dynamic = "force-dynamic";

/** New messages on a request's conversation, for the box that polls while the page is open. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  const db = getDb();
  const r = getRequest(db, (await params).id);
  if (!r || !user || !canReadThread(r, user.id, user.isAdmin)) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  const after = new URL(req.url).searchParams.get("after") ?? undefined;
  const messages = toChatMessages(listThread(db, r, after), r, user.id);
  if (user.id === r.client_id || user.id === r.worker_id) markSeen(db, r.id, user.id);
  return NextResponse.json({ open: threadOpen(r), messages }, { headers: { "Cache-Control": "no-store" } });
}
