import { type Db, newId, now, tx } from "./db";
import { recordEarning } from "./earnings";
import { publishFromRequest } from "./products";
import {
  AppError,
  AUTO_ACCEPT_DAYS,
  DELIVERY_MAX,
  DELIVERY_MIN,
  DETAIL_MAX,
  MAX_ACTIVE_CLAIMS,
  MAX_BUDGET,
  MAX_REVISIONS,
  MIN_BUDGET,
  TITLE_MAX,
  creatorShare,
} from "./rules";
import { type Category, type DueDays, isCategory, isDueDays } from "./categories";

export type RequestStatus =
  | "unpaid" // posted, waiting for payment
  | "open" // paid, waiting for someone to take it
  | "claimed" // someone is working on it
  | "delivered" // waiting for the client to accept
  | "completed"
  | "cancelled" // abandoned before payment
  | "refunded"; // money returned by admin

export interface InfoRequest {
  id: string;
  client_id: string;
  title: string;
  detail: string;
  budget: number;
  allow_resale: number;
  status: RequestStatus;
  worker_id: string | null;
  claimed_at: string | null;
  delivery: string | null;
  delivered_at: string | null;
  revision_note: string | null;
  revisions: number;
  completed_at: string | null;
  payment_ref: string | null;
  paid_at: string | null;
  product_id: string | null;
  category: Category;
  due_days: DueDays;
  is_sample: number;
  created_at: string;
}

const row = (r: unknown) => ({ ...(r as object) }) as InfoRequest;

export function getRequest(db: Db, id: string): InfoRequest | null {
  const r = db.prepare("SELECT * FROM requests WHERE id = ?").get(id);
  return r ? row(r) : null;
}

function mustGet(db: Db, id: string): InfoRequest {
  const r = getRequest(db, id);
  if (!r) throw new AppError("找不到這張需求單");
  return r;
}

function setFields(db: Db, id: string, fields: Partial<InfoRequest>): InfoRequest {
  const keys = Object.keys(fields);
  const sql = `UPDATE requests SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`;
  db.prepare(sql).run(...keys.map((k) => (fields as Record<string, never>)[k]), id);
  return mustGet(db, id);
}

export interface NewRequest {
  clientId: string;
  title: string;
  detail?: string;
  budget: number;
  allowResale: boolean;
  category?: string;
  dueDays?: number;
}

export function validateNewRequest(input: NewRequest): NewRequest {
  const title = String(input.title ?? "").trim();
  const detail = String(input.detail ?? "").trim();
  const budget = Number(input.budget);
  if (title.length < 6) throw new AppError("需求寫清楚一點，至少 6 個字");
  if (title.length > TITLE_MAX) throw new AppError(`需求一句話講完，${TITLE_MAX} 字以內`);
  if (detail.length > DETAIL_MAX) throw new AppError(`補充說明請在 ${DETAIL_MAX} 字以內`);
  if (!Number.isInteger(budget) || budget < MIN_BUDGET || budget > MAX_BUDGET) {
    throw new AppError(`預算要是 ${MIN_BUDGET} 到 ${MAX_BUDGET} 之間的整數`);
  }
  const category = input.category || "other";
  if (!isCategory(category)) throw new AppError("請選一個分類");
  const dueDays = Number(input.dueDays ?? 0);
  if (!isDueDays(dueDays)) throw new AppError("請選希望的交件時間");
  return { ...input, title, detail, budget, category, dueDays, allowResale: Boolean(input.allowResale) };
}

export function createRequest(db: Db, input: NewRequest): InfoRequest {
  const v = validateNewRequest(input);
  const id = newId("req");
  db.prepare(
    `INSERT INTO requests (id, client_id, title, detail, budget, allow_resale, category, due_days, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'unpaid', ?)`
  ).run(id, v.clientId, v.title, v.detail ?? "", v.budget, v.allowResale ? 1 : 0, v.category ?? "other", v.dueDays ?? 0, now());
  return mustGet(db, id);
}

export function setPaymentRef(db: Db, id: string, ref: string): InfoRequest {
  return setFields(db, id, { payment_ref: ref });
}

/** Payment confirmed. Idempotent: a repeated webhook is a no-op. */
export function markRequestPaid(db: Db, id: string): InfoRequest {
  const r = mustGet(db, id);
  if (r.status !== "unpaid") return r;
  return setFields(db, id, { status: "open", paid_at: now() });
}

export function cancelUnpaid(db: Db, id: string, clientId: string): InfoRequest {
  const r = mustGet(db, id);
  if (r.client_id !== clientId) throw new AppError("這不是你的需求單");
  if (r.status !== "unpaid") throw new AppError("已付款的需求單不能直接取消，請聯絡我們");
  return setFields(db, id, { status: "cancelled" });
}

export function claimRequest(db: Db, id: string, workerId: string): InfoRequest {
  return tx(db, () => assignWorker(db, id, workerId));
}

/**
 * Hands an open request to a worker. Call inside a transaction.
 * `busy` is the error when the worker already holds the maximum number of jobs.
 */
export function assignWorker(
  db: Db,
  id: string,
  workerId: string,
  busy = `手上最多同時 ${MAX_ACTIVE_CLAIMS} 張單，先交掉一張再接`
): InfoRequest {
  const r = mustGet(db, id);
  if (r.is_sample) throw new AppError("這是範例委託，不能接單");
  if (r.status !== "open") throw new AppError("這張單已經有人接了");
  if (r.client_id === workerId) throw new AppError("不能接自己發的單");
  const active = db
    .prepare("SELECT COUNT(*) AS n FROM requests WHERE worker_id = ? AND status IN ('claimed','delivered')")
    .get(workerId) as { n: number };
  if (Number(active.n) >= MAX_ACTIVE_CLAIMS) throw new AppError(busy);
  return setFields(db, id, { status: "claimed", worker_id: workerId, claimed_at: now() });
}

/** The worker gives the job back (or an admin takes it away). */
export function releaseClaim(db: Db, id: string, actorId: string, isAdmin = false): InfoRequest {
  const r = mustGet(db, id);
  if (r.status !== "claimed") throw new AppError("這張單目前不在製作中");
  if (!isAdmin && r.worker_id !== actorId) throw new AppError("這不是你接的單");
  return tx(db, () => {
    db.prepare("UPDATE applications SET status = 'released' WHERE request_id = ? AND worker_id = ? AND status = 'picked'").run(
      id,
      r.worker_id
    );
    return setFields(db, id, { status: "open", worker_id: null, claimed_at: null, revision_note: null });
  });
}

export function deliver(db: Db, id: string, workerId: string, content: string): InfoRequest {
  const r = mustGet(db, id);
  if (r.worker_id !== workerId) throw new AppError("這不是你接的單");
  if (r.status !== "claimed") throw new AppError("這張單現在不能交件");
  const text = String(content ?? "").trim();
  if (text.length < DELIVERY_MIN) throw new AppError(`成果至少 ${DELIVERY_MIN} 個字`);
  if (text.length > DELIVERY_MAX) throw new AppError("成果太長了，請拆重點或附連結");
  return setFields(db, id, { status: "delivered", delivery: text, delivered_at: now() });
}

export function requestRevision(db: Db, id: string, clientId: string, note: string): InfoRequest {
  const r = mustGet(db, id);
  if (r.client_id !== clientId) throw new AppError("這不是你的需求單");
  if (r.status !== "delivered") throw new AppError("目前沒有待驗收的成果");
  if (r.revisions >= MAX_REVISIONS) throw new AppError(`已退回 ${MAX_REVISIONS} 次，請聯絡我們處理`);
  const text = String(note ?? "").trim();
  if (text.length < 4) throw new AppError("請說明哪裡要改");
  return setFields(db, id, {
    status: "claimed",
    revision_note: text.slice(0, DETAIL_MAX),
    revisions: r.revisions + 1,
  });
}

/** Client accepts (or admin closes it). Pays the creator and, if agreed, lists it for sale. */
export function completeRequest(db: Db, id: string, actorId: string, isAdmin = false): InfoRequest {
  return tx(db, () => {
    const r = mustGet(db, id);
    if (!isAdmin && r.client_id !== actorId) throw new AppError("這不是你的需求單");
    if (r.status !== "delivered") throw new AppError("目前沒有待驗收的成果");
    if (!r.worker_id) throw new AppError("這張單沒有接單人");
    recordEarning(db, {
      userId: r.worker_id,
      amount: creatorShare(r.budget),
      source: "request",
      refId: r.id,
    });
    const done = setFields(db, id, { status: "completed", completed_at: now() });
    if (!done.allow_resale) return done;
    const product = publishFromRequest(db, done);
    return setFields(db, id, { product_id: product.id });
  });
}

/** Deliveries the client ignored for AUTO_ACCEPT_DAYS are accepted on their behalf. */
export function autoCompleteStale(db: Db, at: Date = new Date()): number {
  const cutoff = new Date(at.getTime() - AUTO_ACCEPT_DAYS * 86400_000).toISOString();
  const stale = db
    .prepare("SELECT id FROM requests WHERE status = 'delivered' AND delivered_at < ?")
    .all(cutoff) as { id: string }[];
  for (const s of stale) completeRequest(db, s.id, "system", true);
  return stale.length;
}

/** Admin: money has been returned to the client outside the system. */
export function markRefunded(db: Db, id: string): InfoRequest {
  const r = mustGet(db, id);
  if (["completed", "cancelled", "refunded", "unpaid"].includes(r.status)) {
    throw new AppError("這張單目前不能標記退款");
  }
  return setFields(db, id, { status: "refunded" });
}

/** NEWOO_SAMPLES=off takes the sample requests off the wall once real ones are plentiful. */
const openOnWall = () => (process.env.NEWOO_SAMPLES === "off" ? "status = 'open' AND is_sample = 0" : "status = 'open'");

export interface BoardQuery {
  q?: string;
  category?: string;
  min?: number;
  max?: number;
  sort?: "new" | "budget";
  limit?: number;
}

/** The request wall: open requests, real ones first, then samples. */
export function searchOpen(db: Db, query: BoardQuery): InfoRequest[] {
  const where = [openOnWall()];
  const args: (string | number)[] = [];
  const q = String(query.q ?? "").trim().slice(0, 50);
  if (q) {
    const like = `%${q.replace(/[!%_]/g, (c) => "!" + c)}%`;
    where.push("(title LIKE ? ESCAPE '!' OR detail LIKE ? ESCAPE '!')");
    args.push(like, like);
  }
  if (isCategory(query.category)) {
    where.push("category = ?");
    args.push(query.category);
  }
  if (Number.isFinite(query.min)) {
    where.push("budget >= ?");
    args.push(Number(query.min));
  }
  if (Number.isFinite(query.max)) {
    where.push("budget <= ?");
    args.push(Number(query.max));
  }
  const order = query.sort === "budget" ? "budget DESC, created_at DESC" : "created_at DESC";
  const sql = `SELECT * FROM requests WHERE ${where.join(" AND ")} ORDER BY is_sample ASC, ${order} LIMIT ?`;
  return db
    .prepare(sql)
    .all(...args, query.limit ?? 100)
    .map(row);
}

export function listOpen(db: Db, limit = 50): InfoRequest[] {
  return searchOpen(db, { limit });
}

export function categoryCounts(db: Db): Partial<Record<Category, number>> {
  const rows = db
    .prepare(`SELECT category, COUNT(*) AS n FROM requests WHERE ${openOnWall()} GROUP BY category`)
    .all() as { category: Category; n: number }[];
  return Object.fromEntries(rows.map((r) => [r.category, Number(r.n)]));
}

/** Other open requests in the same category, for the bottom of a request page. */
export function listSimilar(db: Db, r: InfoRequest, limit = 4): InfoRequest[] {
  return db
    .prepare(
      `SELECT * FROM requests WHERE ${openOnWall()} AND category = ? AND id != ? ORDER BY is_sample ASC, created_at DESC LIMIT ?`
    )
    .all(r.category, r.id, limit)
    .map(row);
}

export function listByClient(db: Db, clientId: string): InfoRequest[] {
  return db
    .prepare("SELECT * FROM requests WHERE client_id = ? AND status != 'cancelled' ORDER BY created_at DESC")
    .all(clientId)
    .map(row);
}

export function listByWorker(db: Db, workerId: string): InfoRequest[] {
  return db
    .prepare("SELECT * FROM requests WHERE worker_id = ? ORDER BY created_at DESC")
    .all(workerId)
    .map(row);
}

export function listAll(db: Db, limit = 200): InfoRequest[] {
  return db
    .prepare("SELECT * FROM requests WHERE status != 'cancelled' AND is_sample = 0 ORDER BY created_at DESC LIMIT ?")
    .all(limit)
    .map(row);
}
