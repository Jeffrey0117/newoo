import type { Db } from "./db";
import { notify } from "./mail";
import { createCheckout, orderIdFor, parseOrderId } from "./payments";
import { getPurchase, getProduct, markPurchasePaid, setPurchaseRef, type Purchase } from "./products";
import { getRequest, markRequestPaid, setPaymentRef, type InfoRequest } from "./requests";
import { AppError } from "./rules";
import { getOrder, markOrderPaid, setOrderRef, type MaterialOrder } from "./material";

function site(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "");
}

/** Returns where to send the browser next. */
export async function checkoutRequest(db: Db, r: InfoRequest, email: string): Promise<string> {
  if (r.status !== "unpaid") return `/requests/${r.id}`;
  const c = await createCheckout({
    orderId: orderIdFor.request(r.id),
    amount: r.budget,
    email,
    description: `newoo 知識委託 ${r.budget} 元`,
    returnUrl: `${site()}/requests/${r.id}?paid=1`,
  });
  setPaymentRef(db, r.id, c.ref);
  if (!c.checkoutUrl) {
    markRequestPaid(db, r.id);
    return `/requests/${r.id}`;
  }
  return c.checkoutUrl;
}

export async function checkoutPurchase(db: Db, pur: Purchase, email: string): Promise<string> {
  const c = await createCheckout({
    orderId: orderIdFor.purchase(pur.id),
    amount: pur.amount,
    email,
    description: `newoo 知識商品 ${pur.amount} 元`,
    returnUrl: `${site()}/shop/${pur.product_id}?paid=1`,
  });
  setPurchaseRef(db, pur.id, c.ref);
  if (!c.checkoutUrl) {
    markPurchasePaid(db, pur.id);
    return `/shop/${pur.product_id}`;
  }
  return c.checkoutUrl;
}

export async function checkoutMaterial(db: Db, order: MaterialOrder, email: string): Promise<string> {
  const c = await createCheckout({
    orderId: orderIdFor.material(order.id),
    amount: order.amount,
    email,
    description: `newoo 教材 ${order.amount} 元`,
    returnUrl: `${site()}/material?paid=1`,
  });
  setOrderRef(db, order.id, c.ref);
  if (!c.checkoutUrl) {
    markOrderPaid(db, order.id);
    return "/material";
  }
  return c.checkoutUrl;
}

export type SettleResult = "paid" | "ignored" | "amount_mismatch";

/** Apply a PayGate purchase.completed event. Idempotent. */
export function settlePayment(db: Db, orderId: string, amount: number): SettleResult {
  const parsed = parseOrderId(orderId);
  if (!parsed) return "ignored";
  if (parsed.kind === "request") {
    const r = getRequest(db, parsed.id);
    if (!r) return "ignored";
    if (amount !== r.budget) return "amount_mismatch";
    const before = r.status;
    markRequestPaid(db, r.id);
    if (before === "unpaid") {
      const u = db.prepare("SELECT email FROM users WHERE id = ?").get(r.client_id) as { email: string };
      notify(u.email, "需求已刊登", `「${r.title}」已付款並刊登在需求牆，有人接單或交件時會再通知你。`, `/requests/${r.id}`);
    }
    return "paid";
  }
  if (parsed.kind === "material") {
    const order = getOrder(db, parsed.id);
    if (!order) return "ignored";
    // The amount was fixed by the server when the order was opened.
    if (amount !== order.amount) return "amount_mismatch";
    return markOrderPaid(db, order.id).status === "paid" ? "paid" : "ignored";
  }
  const pur = getPurchase(db, parsed.id);
  if (!pur) return "ignored";
  if (amount !== pur.amount) return "amount_mismatch";
  markPurchasePaid(db, pur.id);
  return "paid";
}

export function requireProduct(db: Db, id: string) {
  const p = getProduct(db, id);
  if (!p) throw new AppError("找不到這份資料");
  return p;
}
