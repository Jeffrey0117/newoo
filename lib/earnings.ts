import { type Db, newId, now } from "./db";
import { AppError, MIN_AFFILIATE_PAYOUT } from "./rules";

export type EarningSource = "request" | "sale" | "affiliate" | "affiliate_reversal";

export interface Earning {
  id: string;
  user_id: string;
  /** Negative for a reversal of a commission that was already paid out. */
  amount: number;
  source: EarningSource;
  ref_id: string;
  /** void = cancelled before it was paid out (e.g. the sale was refunded). */
  status: "owed" | "paid" | "void";
  created_at: string;
  paid_at: string | null;
  /** Payable from this moment; null = straight away. */
  available_at: string | null;
}

const asEarning = (r: unknown) => ({ ...(r as object) }) as Earning;

/** Idempotent per (source, ref_id): a repeated webhook never pays twice. */
export function recordEarning(
  db: Db,
  e: { userId: string; amount: number; source: EarningSource; refId: string; availableAt?: string | null }
): void {
  db.prepare(
    `INSERT OR IGNORE INTO earnings (id, user_id, amount, source, ref_id, status, created_at, available_at)
     VALUES (?, ?, ?, ?, ?, 'owed', ?, ?)`
  ).run(newId("ern"), e.userId, e.amount, e.source, e.refId, now(), e.availableAt ?? null);
}

export function getEarning(db: Db, source: EarningSource, refId: string): Earning | null {
  const r = db.prepare("SELECT * FROM earnings WHERE source = ? AND ref_id = ?").get(source, refId);
  return r ? asEarning(r) : null;
}

/**
 * Take back an earning because the sale behind it was refunded. Not paid out
 * yet → it is voided. Already paid out → a negative entry is booked that the
 * next payout deducts. Idempotent.
 */
export function reverseEarning(db: Db, source: EarningSource, refId: string): void {
  const e = getEarning(db, source, refId);
  if (!e || e.status === "void") return;
  if (e.status === "owed") {
    db.prepare("UPDATE earnings SET status = 'void' WHERE id = ?").run(e.id);
    return;
  }
  recordEarning(db, { userId: e.user_id, amount: -e.amount, source: "affiliate_reversal", refId });
}

export function listEarnings(db: Db, userId: string): Earning[] {
  return db.prepare("SELECT * FROM earnings WHERE user_id = ? ORDER BY created_at DESC").all(userId).map(asEarning);
}

export function balances(db: Db, userId: string): { owed: number; paid: number } {
  const row = db
    .prepare(
      `SELECT COALESCE(SUM(CASE WHEN status='owed' THEN amount END),0) AS owed,
              COALESCE(SUM(CASE WHEN status='paid' THEN amount END),0) AS paid
       FROM earnings WHERE user_id = ?`
    )
    .get(userId) as { owed: number; paid: number };
  return { owed: Number(row.owed), paid: Number(row.paid) };
}

export interface OwedRow {
  user_id: string;
  email: string;
  name: string;
  payout_info: string;
  owed: number;
}

const PAYABLE = "e.status = 'owed' AND (e.available_at IS NULL OR e.available_at <= ?)";
/** Net positive, and either over the commission minimum or including creator fees. */
const READY = `SUM(e.amount) > 0 AND (SUM(e.amount) >= ${MIN_AFFILIATE_PAYOUT}
  OR SUM(CASE WHEN e.source IN ('request','sale') THEN 1 ELSE 0 END) > 0)`;

/** Everyone the platform owes money to right now (past the hold, net of reversals). */
export function listOwed(db: Db, at: Date = new Date()): OwedRow[] {
  return db
    .prepare(
      `SELECT e.user_id, u.email, u.name, u.payout_info, SUM(e.amount) AS owed
       FROM earnings e JOIN users u ON u.id = e.user_id
       WHERE ${PAYABLE} GROUP BY e.user_id HAVING ${READY} ORDER BY owed DESC`
    )
    .all(at.toISOString())
    .map((r) => ({ ...r }) as unknown as OwedRow);
}

/** Mark every payable earning of a user as paid out. Returns the net total. */
export function markUserPaid(db: Db, userId: string, at: Date = new Date()): number {
  const iso = at.toISOString();
  const row = db
    .prepare(
      `SELECT COALESCE(SUM(e.amount),0) AS net, (${READY}) AS ready FROM earnings e WHERE e.user_id = ? AND ${PAYABLE}`
    )
    .get(userId, iso) as { net: number; ready: number | null };
  const net = Number(row.net);
  if (!row.ready) throw new AppError("這個人目前沒有達到撥款門檻的款項");
  db.prepare(`UPDATE earnings AS e SET status='paid', paid_at=? WHERE e.user_id=? AND ${PAYABLE}`).run(
    now(),
    userId,
    iso
  );
  return net;
}
