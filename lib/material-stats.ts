import type { Db } from "./db";

export interface MaterialDashboard {
  /** Orders that were paid, including ones refunded later. */
  sold: number;
  refunded: number;
  /** Money kept: paid minus refunded. */
  revenue: number;
  referred: number;
  affiliates: number;
  clicks: number;
  commission: { holding: number; payable: number; paid: number; reversed: number };
}

export interface AffiliateRow {
  user_id: string;
  name: string;
  email: string;
  code: string;
  clicks: number;
  orders: number;
  refunded: number;
  /** Commission earned and not taken back (holding + payable + paid). */
  earned: number;
}

const n = (v: unknown) => Number(v ?? 0);

export function materialDashboard(db: Db, at: Date = new Date()): MaterialDashboard {
  const iso = at.toISOString();
  const o = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN status IN ('paid','refunded') THEN 1 END),0) AS sold,
         COALESCE(SUM(CASE WHEN status='refunded' THEN 1 END),0) AS refunded,
         COALESCE(SUM(CASE WHEN status='paid' THEN amount END),0) AS revenue,
         COALESCE(SUM(CASE WHEN status IN ('paid','refunded') AND affiliate_id IS NOT NULL THEN 1 END),0) AS referred
       FROM material_orders`
    )
    .get() as Record<string, number>;
  const a = db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(clicks),0) AS clicks FROM affiliates").get() as Record<
    string,
    number
  >;
  const e = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN status='owed' AND available_at > ? THEN amount END),0) AS holding,
         COALESCE(SUM(CASE WHEN status='owed' AND (available_at IS NULL OR available_at <= ?) THEN amount END),0) AS payable,
         COALESCE(SUM(CASE WHEN status='paid' THEN amount END),0) AS paid,
         COALESCE(SUM(CASE WHEN status='void' THEN amount END),0)
           - COALESCE(SUM(CASE WHEN source='affiliate_reversal' THEN amount END),0) AS reversed
       FROM earnings WHERE source IN ('affiliate','affiliate_reversal')`
    )
    .get(iso, iso) as Record<string, number>;
  return {
    sold: n(o.sold),
    refunded: n(o.refunded),
    revenue: n(o.revenue),
    referred: n(o.referred),
    affiliates: n(a.n),
    clicks: n(a.clicks),
    commission: { holding: n(e.holding), payable: n(e.payable), paid: n(e.paid), reversed: n(e.reversed) },
  };
}

export function affiliateTable(db: Db): AffiliateRow[] {
  return db
    .prepare(
      `SELECT a.user_id, u.name, u.email, a.code, a.clicks,
         (SELECT COUNT(*) FROM material_orders o WHERE o.affiliate_id = a.user_id AND o.status IN ('paid','refunded')) AS orders,
         (SELECT COUNT(*) FROM material_orders o WHERE o.affiliate_id = a.user_id AND o.status = 'refunded') AS refunded,
         (SELECT COALESCE(SUM(e.amount),0) FROM earnings e WHERE e.user_id = a.user_id
            AND e.source IN ('affiliate','affiliate_reversal') AND e.status != 'void') AS earned
       FROM affiliates a JOIN users u ON u.id = a.user_id
       ORDER BY orders DESC, a.clicks DESC`
    )
    .all()
    .map((r) => ({ ...(r as object) }) as AffiliateRow);
}
