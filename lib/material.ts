import { type Db, newId, now, tx } from "./db";
import { findByCode } from "./affiliates";
import { recordEarning, reverseEarning } from "./earnings";
import { AFFILIATE_COMMISSION, AppError, COMMISSION_HOLD_DAYS, DELIVERY_MAX, MATERIAL_PRICE, TITLE_MAX } from "./rules";

export interface Material {
  id: "main";
  title: string;
  summary: string;
  content: string;
  published: number;
  updated_at: string;
}

export interface MaterialOrder {
  id: string;
  buyer_id: string;
  amount: number;
  affiliate_id: string | null;
  commission: number;
  status: "pending" | "paid" | "refunded";
  payment_ref: string | null;
  created_at: string;
  paid_at: string | null;
  refunded_at: string | null;
}

const SUMMARY_MAX = 5000;
const DAY_MS = 24 * 60 * 60 * 1000;

const asOrder = (r: unknown) => ({ ...(r as object) }) as MaterialOrder;

export function getMaterial(db: Db): Material {
  const r = db.prepare("SELECT * FROM material WHERE id = 'main'").get();
  if (r) return { ...(r as object) } as Material;
  return { id: "main", title: "", summary: "", content: "", published: 0, updated_at: "" };
}

/** Admin edits the material. The price is not editable here: it is MATERIAL_PRICE. */
export function saveMaterial(
  db: Db,
  input: { title: string; summary: string; content: string; published: boolean }
): Material {
  const title = input.title.trim();
  const summary = input.summary.trim();
  const content = input.content.trim();
  if (title.length > TITLE_MAX || summary.length > SUMMARY_MAX || content.length > DELIVERY_MAX) {
    throw new AppError("內容太長了");
  }
  if (input.published && (!title || !content)) throw new AppError("要上架，標題和內容都要填");
  db.prepare(
    `INSERT INTO material (id, title, summary, content, published, updated_at) VALUES ('main', ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET title=excluded.title, summary=excluded.summary,
       content=excluded.content, published=excluded.published, updated_at=excluded.updated_at`
  ).run(title, summary, content, input.published ? 1 : 0, now());
  return getMaterial(db);
}

export function getOrder(db: Db, id: string): MaterialOrder | null {
  const r = db.prepare("SELECT * FROM material_orders WHERE id = ?").get(id);
  return r ? asOrder(r) : null;
}

export function ownsMaterial(db: Db, userId: string | null): boolean {
  if (!userId) return false;
  return Boolean(db.prepare("SELECT 1 FROM material_orders WHERE buyer_id = ? AND status = 'paid'").get(userId));
}

/**
 * Open an order. Price and commission come from the server rules, never from
 * the request. `refCode` is the referral cookie: unknown codes and buying
 * through your own code earn nobody a commission.
 */
export function createMaterialOrder(db: Db, buyerId: string, refCode: string | null | undefined): MaterialOrder {
  if (!getMaterial(db).published) throw new AppError("教材還沒開賣");
  if (ownsMaterial(db, buyerId)) throw new AppError("你已經買過這份教材了");
  const affiliate = findByCode(db, refCode);
  const affiliateId = affiliate && affiliate.user_id !== buyerId ? affiliate.user_id : null;
  const id = newId("mor");
  db.prepare(
    `INSERT INTO material_orders (id, buyer_id, amount, affiliate_id, commission, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'pending', ?)`
  ).run(id, buyerId, MATERIAL_PRICE, affiliateId, affiliateId ? AFFILIATE_COMMISSION : 0, now());
  return getOrder(db, id)!;
}

export function setOrderRef(db: Db, id: string, ref: string): void {
  db.prepare("UPDATE material_orders SET payment_ref = ? WHERE id = ?").run(ref, id);
}

/**
 * Payment confirmed. Only a pending order can become paid, so a webhook that
 * arrives after a refund grants nothing. Repeats are no-ops.
 */
export function markOrderPaid(db: Db, id: string, at: Date = new Date()): MaterialOrder {
  return tx(db, () => {
    const o = getOrder(db, id);
    if (!o) throw new AppError("找不到這筆訂單");
    if (o.status !== "pending") return o;
    db.prepare("UPDATE material_orders SET status='paid', paid_at=? WHERE id=?").run(at.toISOString(), id);
    if (o.affiliate_id && o.commission > 0) {
      recordEarning(db, {
        userId: o.affiliate_id,
        amount: o.commission,
        source: "affiliate",
        refId: o.id,
        availableAt: new Date(at.getTime() + COMMISSION_HOLD_DAYS * DAY_MS).toISOString(),
      });
    }
    return getOrder(db, id)!;
  });
}

/** The money went back through the payment provider's back office; take back access and commission. */
export function refundOrder(db: Db, id: string): MaterialOrder {
  return tx(db, () => {
    const o = getOrder(db, id);
    if (!o) throw new AppError("找不到這筆訂單");
    if (o.status === "refunded") return o;
    if (o.status !== "paid") throw new AppError("還沒付款的訂單不用退款");
    db.prepare("UPDATE material_orders SET status='refunded', refunded_at=? WHERE id=?").run(now(), id);
    reverseEarning(db, "affiliate", o.id);
    return getOrder(db, id)!;
  });
}

export type OrderRow = MaterialOrder & { buyer_email: string; affiliate_code: string | null };

export function listOrders(db: Db, limit = 100): OrderRow[] {
  return db
    .prepare(
      `SELECT o.*, u.email AS buyer_email, a.code AS affiliate_code
       FROM material_orders o JOIN users u ON u.id = o.buyer_id
       LEFT JOIN affiliates a ON a.user_id = o.affiliate_id
       WHERE o.status IN ('paid','refunded') ORDER BY o.paid_at DESC LIMIT ?`
    )
    .all(limit)
    .map((r) => ({ ...(r as object) }) as OrderRow);
}
