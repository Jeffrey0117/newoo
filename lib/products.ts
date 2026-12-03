import { type Db, newId, now, tx } from "./db";
import { recordEarning } from "./earnings";
import type { InfoRequest } from "./requests";
import { AppError, MIN_BUDGET, PREVIEW_LENGTH, creatorShare } from "./rules";

export interface Product {
  id: string;
  request_id: string;
  creator_id: string;
  title: string;
  preview: string;
  content: string;
  price: number;
  sales: number;
  hidden: number;
  created_at: string;
}

export interface Purchase {
  id: string;
  product_id: string;
  buyer_id: string;
  amount: number;
  status: "pending" | "paid";
  payment_ref: string | null;
  created_at: string;
  paid_at: string | null;
}

const asProduct = (r: unknown) => ({ ...(r as object) }) as Product;
const asPurchase = (r: unknown) => ({ ...(r as object) }) as Purchase;

export function makePreview(content: string): string {
  const flat = content.replace(/\s+/g, " ").trim();
  return flat.length > PREVIEW_LENGTH ? `${flat.slice(0, PREVIEW_LENGTH)}…` : flat;
}

/** A completed commission becomes a product anyone can buy. */
export function publishFromRequest(db: Db, r: InfoRequest): Product {
  if (!r.worker_id || !r.delivery) throw new AppError("這張單還沒有成果");
  const existing = db.prepare("SELECT * FROM products WHERE request_id = ?").get(r.id);
  if (existing) return asProduct(existing);
  const id = newId("prd");
  db.prepare(
    `INSERT INTO products (id, request_id, creator_id, title, preview, content, price, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    r.id,
    r.worker_id,
    r.title,
    makePreview(r.delivery),
    r.delivery,
    Math.max(MIN_BUDGET, r.budget),
    now()
  );
  return getProduct(db, id)!;
}

export function getProduct(db: Db, id: string): Product | null {
  const r = db.prepare("SELECT * FROM products WHERE id = ?").get(id);
  return r ? asProduct(r) : null;
}

export function listProducts(db: Db, limit = 60): Product[] {
  return db
    .prepare("SELECT * FROM products WHERE hidden = 0 ORDER BY sales DESC, created_at DESC LIMIT ?")
    .all(limit)
    .map(asProduct);
}

export function listAllProducts(db: Db): Product[] {
  return db.prepare("SELECT * FROM products ORDER BY created_at DESC").all().map(asProduct);
}

export function setHidden(db: Db, id: string, hidden: boolean): void {
  db.prepare("UPDATE products SET hidden = ? WHERE id = ?").run(hidden ? 1 : 0, id);
}

/** Who may read the full content: creator, the original client, paying buyers. */
export function canRead(db: Db, p: Product, userId: string | null, isAdmin = false): boolean {
  if (isAdmin) return true;
  if (!userId) return false;
  if (p.creator_id === userId) return true;
  const req = db.prepare("SELECT client_id FROM requests WHERE id = ?").get(p.request_id) as
    | { client_id: string }
    | undefined;
  if (req?.client_id === userId) return true;
  const bought = db
    .prepare("SELECT 1 FROM purchases WHERE product_id = ? AND buyer_id = ? AND status = 'paid'")
    .get(p.id, userId);
  return Boolean(bought);
}

export function createPurchase(db: Db, productId: string, buyerId: string): Purchase {
  const p = getProduct(db, productId);
  if (!p || p.hidden) throw new AppError("這份資料已下架");
  if (canRead(db, p, buyerId)) throw new AppError("你已經可以看這份資料了");
  const id = newId("pur");
  db.prepare(
    `INSERT INTO purchases (id, product_id, buyer_id, amount, status, created_at)
     VALUES (?, ?, ?, ?, 'pending', ?)`
  ).run(id, p.id, buyerId, p.price, now());
  return getPurchase(db, id)!;
}

export function getPurchase(db: Db, id: string): Purchase | null {
  const r = db.prepare("SELECT * FROM purchases WHERE id = ?").get(id);
  return r ? asPurchase(r) : null;
}

export function setPurchaseRef(db: Db, id: string, ref: string): void {
  db.prepare("UPDATE purchases SET payment_ref = ? WHERE id = ?").run(ref, id);
}

/** Payment confirmed. Idempotent. Credits the creator their share. */
export function markPurchasePaid(db: Db, id: string): Purchase {
  return tx(db, () => {
    const pur = getPurchase(db, id);
    if (!pur) throw new AppError("找不到這筆購買");
    if (pur.status === "paid") return pur;
    db.prepare("UPDATE purchases SET status='paid', paid_at=? WHERE id=?").run(now(), id);
    db.prepare("UPDATE products SET sales = sales + 1 WHERE id = ?").run(pur.product_id);
    const p = getProduct(db, pur.product_id)!;
    recordEarning(db, {
      userId: p.creator_id,
      amount: creatorShare(pur.amount),
      source: "sale",
      refId: pur.id,
    });
    return getPurchase(db, id)!;
  });
}

export function listPurchasesByBuyer(db: Db, buyerId: string): (Purchase & { title: string })[] {
  return db
    .prepare(
      `SELECT pu.*, p.title FROM purchases pu JOIN products p ON p.id = pu.product_id
       WHERE pu.buyer_id = ? AND pu.status = 'paid' ORDER BY pu.paid_at DESC`
    )
    .all(buyerId)
    .map((r) => ({ ...(r as object) }) as Purchase & { title: string });
}
