import { type Db, newId, now } from "./db";
import { getRequest, type InfoRequest } from "./requests";
import { AppError, MESSAGE_MAX } from "./rules";

/**
 * The conversation on a request between the client and the worker doing it.
 * One thread per (request, worker): someone picked after a give-back starts fresh.
 */
export interface Message {
  id: string;
  request_id: string;
  worker_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

/** Messages can be sent while the job runs; afterwards the thread is read-only. */
export function threadOpen(r: InfoRequest): boolean {
  return Boolean(r.worker_id) && (r.status === "claimed" || r.status === "delivered");
}

/** Client, current worker, or an admin. */
export function canReadThread(r: InfoRequest, userId: string | null, isAdmin = false): boolean {
  if (!r.worker_id || !userId) return false;
  return isAdmin || userId === r.client_id || userId === r.worker_id;
}

export function sendMessage(db: Db, requestId: string, senderId: string, body: string): Message {
  const r = getRequest(db, requestId);
  if (!r) throw new AppError("找不到這張需求單");
  if (senderId !== r.client_id && senderId !== r.worker_id) throw new AppError("只有委託人和接單人能在這裡留言");
  if (!threadOpen(r)) throw new AppError("這張單已經結束，不能再留言");
  const text = String(body ?? "").trim();
  if (!text) throw new AppError("訊息是空的");
  if (text.length > MESSAGE_MAX) throw new AppError(`一則訊息 ${MESSAGE_MAX} 字以內`);
  const m: Message = { id: newId("msg"), request_id: r.id, worker_id: r.worker_id!, sender_id: senderId, body: text, created_at: now() };
  db.prepare(
    "INSERT INTO messages (id, request_id, worker_id, sender_id, body, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(m.id, m.request_id, m.worker_id, m.sender_id, m.body, m.created_at);
  return m;
}

/**
 * The current worker's thread, oldest first. `after` returns messages from that moment on
 * (inclusive, so one written in the same millisecond is not lost; callers drop ids they have).
 */
export function listThread(db: Db, r: InfoRequest, after?: string): Message[] {
  if (!r.worker_id) return [];
  return db
    .prepare(
      "SELECT * FROM messages WHERE request_id = ? AND worker_id = ? AND created_at >= ? ORDER BY created_at, rowid"
    )
    .all(r.id, r.worker_id, after ?? "")
    .map((m) => ({ ...(m as unknown as Message) }));
}

function seenRow(db: Db, requestId: string, userId: string) {
  return db.prepare("SELECT seen_at, notified_at FROM thread_seen WHERE request_id = ? AND user_id = ?").get(requestId, userId) as
    | { seen_at: string | null; notified_at: string | null }
    | undefined;
}

export function markSeen(db: Db, requestId: string, userId: string, at: Date = new Date()): void {
  db.prepare(
    `INSERT INTO thread_seen (request_id, user_id, seen_at) VALUES (?, ?, ?)
     ON CONFLICT(request_id, user_id) DO UPDATE SET seen_at = excluded.seen_at`
  ).run(requestId, userId, at.toISOString());
}

export function unreadCount(db: Db, r: InfoRequest, userId: string): number {
  if (!r.worker_id) return 0;
  const seen = seenRow(db, r.id, userId)?.seen_at ?? "";
  const n = db
    .prepare("SELECT COUNT(*) AS n FROM messages WHERE request_id = ? AND worker_id = ? AND sender_id != ? AND created_at > ?")
    .get(r.id, r.worker_id, userId, seen) as { n: number };
  return Number(n.n);
}

/**
 * Whether to e-mail this person about a new message, and if so record that we did.
 * One mail per unread batch: after a notice, the next one waits until they have read the thread.
 */
export function claimNotice(db: Db, requestId: string, userId: string): boolean {
  const s = seenRow(db, requestId, userId);
  const due = !s?.notified_at || (s.seen_at !== null && s.seen_at >= s.notified_at);
  if (!due) return false;
  db.prepare(
    `INSERT INTO thread_seen (request_id, user_id, notified_at) VALUES (?, ?, ?)
     ON CONFLICT(request_id, user_id) DO UPDATE SET notified_at = excluded.notified_at`
  ).run(requestId, userId, now());
  return true;
}
