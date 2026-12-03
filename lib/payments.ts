import crypto from "node:crypto";

export interface CheckoutInput {
  orderId: string;
  amount: number;
  email: string;
  description: string;
  returnUrl: string;
}

/** checkoutUrl is absent when the payment already succeeded (mock driver). */
export interface Checkout {
  ref: string;
  checkoutUrl?: string;
}

/** PayGate order ids tell the webhook what was paid for. */
export const orderIdFor = {
  request: (id: string) => `NW-R-${id}`,
  purchase: (id: string) => `NW-P-${id}`,
  material: (id: string) => `NW-M-${id}`,
};

export type OrderKind = "request" | "purchase" | "material";
const KINDS: Record<string, OrderKind> = { R: "request", P: "purchase", M: "material" };

export function parseOrderId(orderId: string): { kind: OrderKind; id: string } | null {
  const m = /^NW-([RPM])-([a-z]{3}_[a-f0-9]{16})$/.exec(orderId);
  if (!m) return null;
  return { kind: KINDS[m[1]], id: m[2] };
}

function driver(): "mock" | "paygate" {
  const d = process.env.PAYMENT_DRIVER || "mock";
  if (d !== "mock" && d !== "paygate") throw new Error(`unknown PAYMENT_DRIVER: ${d}`);
  if (d === "mock" && process.env.NODE_ENV === "production" && !process.env.ALLOW_MOCK_PAYMENTS) {
    throw new Error("PAYMENT_DRIVER=mock is refused in production");
  }
  return d;
}

export function isMockPayments(): boolean {
  return driver() === "mock";
}

export async function createCheckout(input: CheckoutInput): Promise<Checkout> {
  if (driver() === "mock") return { ref: `mock_${input.orderId}` };

  const base = (process.env.PAYGATE_URL || "").replace(/\/+$/, "");
  const token = process.env.PAYGATE_TOKEN;
  if (!base || !token) throw new Error("PAYGATE_URL and PAYGATE_TOKEN are required");
  const res = await fetch(`${base}/api/payments/create`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      product: process.env.PAYGATE_PRODUCT || "newoo",
      order_id: input.orderId,
      amount: input.amount,
      email: input.email,
      item_desc: input.description.slice(0, 50),
      return_url: input.returnUrl,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    success?: boolean;
    error?: string;
    payment?: { id: string; checkout_url: string };
  };
  if (!res.ok || data.success === false || !data.payment) {
    throw new Error(`PayGate create failed (${res.status}): ${data.error ?? "unknown"}`);
  }
  return { ref: data.payment.id, checkoutUrl: data.payment.checkout_url };
}

export function verifyWebhookSignature(body: string, signature: string, secret: string | undefined): boolean {
  if (!secret || !signature.startsWith("sha256=")) return false;
  const expected = crypto.createHmac("sha256", secret).update(body).digest("hex");
  const given = signature.slice(7);
  if (given.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(given, "hex"));
}
