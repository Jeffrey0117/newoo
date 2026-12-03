import { type Db, newId, now } from "./db";

export interface Earning {
  id: string;
  user_id: string;
  amount: number;
  source: "request" | "sale";
  ref_id: string;
  status: "owed" | "paid";
  created_at: string;
  paid_at: string | null;
}

/** Idempotent per (source, ref_id): a repeated webhook never pays twice. */
export function recordEarning(
  db: Db,
  e: { userId: string; amount: number; source: Earning["source"]; refId: string }
): void {
  db.prepare(
    `INSERT OR IGNORE INTO earnings (id, user_id, amount, source, ref_id, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'owed', ?)`
  ).run(newId("ern"), e.userId, e.amount, e.source, e.refId, now());
}

export function listEarnings(db: Db, userId: string): Earning[] {
  return db
    .prepare("SELECT * FROM earnings WHERE user_id = ? ORDER BY created_at DESC")
    .all(userId)
    .map((r) => ({ ...r }) as unknown as Earning);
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

/** Everyone the platform currently owes money to. */
export function listOwed(db: Db): OwedRow[] {
  return db
    .prepare(
      `SELECT e.user_id, u.email, u.name, u.payout_info, SUM(e.amount) AS owed
       FROM earnings e JOIN users u ON u.id = e.user_id
       WHERE e.status = 'owed' GROUP BY e.user_id ORDER BY owed DESC`
    )
    .all()
    .map((r) => ({ ...r }) as unknown as OwedRow);
}

/** Mark every owed earning of a user as paid out. Returns the total. */
export function markUserPaid(db: Db, userId: string): number {
  const { owed } = balances(db, userId);
  db.prepare("UPDATE earnings SET status='paid', paid_at=? WHERE user_id=? AND status='owed'").run(
    now(),
    userId
  );
  return owed;
}
