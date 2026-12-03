import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { verifyWebhookSignature } from "@/lib/payments";
import { settlePayment } from "@/lib/settle";

export const dynamic = "force-dynamic";

/** PayGate tells us a one-time payment went through. */
export async function POST(request: Request) {
  const body = await request.text();
  const signature = request.headers.get("x-webhook-signature") ?? "";
  if (!verifyWebhookSignature(body, signature, process.env.PAYGATE_WEBHOOK_SECRET)) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  let payload: { event?: string; data?: { purchase?: { order_id?: string; amount?: number } } };
  try {
    payload = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  if (payload.event !== "purchase.completed") return NextResponse.json({ success: true, ignored: true });

  const orderId = String(payload.data?.purchase?.order_id ?? "");
  const amount = Number(payload.data?.purchase?.amount);
  try {
    const result = settlePayment(getDb(), orderId, amount);
    if (result === "amount_mismatch") console.error(`[webhook] amount mismatch for ${orderId}: ${amount}`);
    // Ack everything we understood so PayGate stops retrying.
    return NextResponse.json({ success: true, result });
  } catch (e) {
    console.error("[webhook] settle failed:", e);
    return NextResponse.json({ error: "settle failed" }, { status: 500 });
  }
}
