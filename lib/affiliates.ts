import crypto from "node:crypto";
import { type Db, now } from "./db";

export interface Affiliate {
  user_id: string;
  code: string;
  clicks: number;
  created_at: string;
}

/** No 0/O, 1/I/L: codes get read out loud and typed by hand. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;
const CODE_RE = new RegExp(`^[${ALPHABET}]{${CODE_LENGTH}}$`);

const asAffiliate = (r: unknown) => ({ ...(r as object) }) as Affiliate;

export function generateCode(): string {
  let out = "";
  for (let i = 0; i < CODE_LENGTH; i++) out += ALPHABET[crypto.randomInt(ALPHABET.length)];
  return out;
}

/** Canonical form of a code someone typed or clicked; null if it cannot be one. */
export function normalizeCode(raw: string | undefined | null): string | null {
  const code = String(raw ?? "").trim().toUpperCase();
  return CODE_RE.test(code) ? code : null;
}

export function getAffiliate(db: Db, userId: string): Affiliate | null {
  const r = db.prepare("SELECT * FROM affiliates WHERE user_id = ?").get(userId);
  return r ? asAffiliate(r) : null;
}

export function findByCode(db: Db, raw: string | undefined | null): Affiliate | null {
  const code = normalizeCode(raw);
  if (!code) return null;
  const r = db.prepare("SELECT * FROM affiliates WHERE code = ?").get(code);
  return r ? asAffiliate(r) : null;
}

/** Free and instant. Applying again returns the same code. */
export function applyAffiliate(db: Db, userId: string, makeCode: () => string = generateCode): Affiliate {
  const existing = getAffiliate(db, userId);
  if (existing) return existing;
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = makeCode();
    const r = db
      .prepare("INSERT OR IGNORE INTO affiliates (user_id, code, created_at) VALUES (?, ?, ?)")
      .run(userId, code, now());
    if (Number(r.changes) === 1) return getAffiliate(db, userId)!;
    // Either the code was taken (draw again) or a parallel request just created ours.
    const raced = getAffiliate(db, userId);
    if (raced) return raced;
  }
  throw new Error("could not draw a unique affiliate code");
}

/** Count a click on a referral link. Returns the affiliate, or null for an unknown code. */
export function recordClick(db: Db, raw: string | undefined | null): Affiliate | null {
  const a = findByCode(db, raw);
  if (!a) return null;
  db.prepare("UPDATE affiliates SET clicks = clicks + 1 WHERE user_id = ?").run(a.user_id);
  return { ...a, clicks: a.clicks + 1 };
}

export interface AffiliateStats {
  clicks: number;
  orders: number;
  refunded: number;
  /** Commission still inside the hold period. */
  holding: number;
  /** Past the hold, waiting for the next payout (net of reversals). */
  payable: number;
  paid: number;
  /** Commission taken back because the sale was refunded. */
  reversed: number;
}

export function affiliateStats(db: Db, userId: string, at: Date = new Date()): AffiliateStats {
  const a = getAffiliate(db, userId);
  const o = db
    .prepare(
      `SELECT COALESCE(SUM(CASE WHEN status IN ('paid','refunded') THEN 1 END),0) AS orders,
              COALESCE(SUM(CASE WHEN status = 'refunded' THEN 1 END),0) AS refunded
       FROM material_orders WHERE affiliate_id = ?`
    )
    .get(userId) as { orders: number; refunded: number };
  const e = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN status='owed' AND available_at > ? THEN amount END),0) AS holding,
         COALESCE(SUM(CASE WHEN status='owed' AND (available_at IS NULL OR available_at <= ?) THEN amount END),0) AS payable,
         COALESCE(SUM(CASE WHEN status='paid' THEN amount END),0) AS paid,
         COALESCE(SUM(CASE WHEN status='void' THEN amount END),0)
           - COALESCE(SUM(CASE WHEN source='affiliate_reversal' THEN amount END),0) AS reversed
       FROM earnings WHERE user_id = ? AND source IN ('affiliate','affiliate_reversal')`
    )
    .get(at.toISOString(), at.toISOString(), userId) as Record<string, number>;
  return {
    clicks: a?.clicks ?? 0,
    orders: Number(o.orders),
    refunded: Number(o.refunded),
    holding: Number(e.holding),
    payable: Number(e.payable),
    paid: Number(e.paid),
    reversed: Number(e.reversed),
  };
}

export interface CommissionRow {
  order_id: string;
  amount: number;
  status: "owed" | "paid" | "void";
  source: "affiliate" | "affiliate_reversal";
  available_at: string | null;
  created_at: string;
}

export function listCommissions(db: Db, userId: string, limit = 100): CommissionRow[] {
  return db
    .prepare(
      `SELECT ref_id AS order_id, amount, status, source, available_at, created_at FROM earnings
       WHERE user_id = ? AND source IN ('affiliate','affiliate_reversal') ORDER BY created_at DESC LIMIT ?`
    )
    .all(userId, limit)
    .map((r) => ({ ...(r as object) }) as CommissionRow);
}
