import crypto from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { openDb, type Db } from "@/lib/db";
import { upsertUser } from "@/lib/users";
import { claimRequest, completeRequest, createRequest, deliver, getRequest } from "@/lib/requests";
import { createPurchase, getPurchase } from "@/lib/products";
import { orderIdFor, parseOrderId, verifyWebhookSignature } from "@/lib/payments";
import { settlePayment } from "@/lib/settle";
import { linkify } from "@/lib/format";

let db: Db;
beforeEach(() => {
  db = openDb(":memory:");
  upsertUser(db, { id: "client", email: "c@x.tw", name: "c" });
  upsertUser(db, { id: "worker", email: "w@x.tw", name: "w" });
  upsertUser(db, { id: "buyer", email: "b@x.tw", name: "b" });
});

describe("order ids", () => {
  it("round-trips and rejects anything else", () => {
    expect(parseOrderId(orderIdFor.request("req_0123456789abcdef"))).toEqual({ kind: "request", id: "req_0123456789abcdef" });
    expect(parseOrderId(orderIdFor.purchase("pur_0123456789abcdef"))).toEqual({ kind: "purchase", id: "pur_0123456789abcdef" });
    expect(parseOrderId("NW-R-req_x' OR 1=1")).toBeNull();
    expect(parseOrderId("PD123")).toBeNull();
  });
});

describe("settlePayment", () => {
  it("opens a request only when the paid amount matches", () => {
    const r = createRequest(db, { clientId: "client", title: "整理 20 個網站設計案例", budget: 199, allowResale: true });
    expect(settlePayment(db, orderIdFor.request(r.id), 99)).toBe("amount_mismatch");
    expect(getRequest(db, r.id)!.status).toBe("unpaid");
    expect(settlePayment(db, orderIdFor.request(r.id), 199)).toBe("paid");
    expect(settlePayment(db, orderIdFor.request(r.id), 199)).toBe("paid");
    expect(getRequest(db, r.id)!.status).toBe("open");
  });

  it("unlocks a purchase", () => {
    const r = createRequest(db, { clientId: "client", title: "整理 20 個網站設計案例", budget: 99, allowResale: true });
    settlePayment(db, orderIdFor.request(r.id), 99);
    claimRequest(db, r.id, "worker");
    deliver(db, r.id, "worker", "https://example.com 案例一 …… 案例二 …… 共 20 個網站設計案例與重點");
    const done = completeRequest(db, r.id, "client");
    const pur = createPurchase(db, done.product_id!, "buyer");
    expect(settlePayment(db, orderIdFor.purchase(pur.id), 99)).toBe("paid");
    expect(getPurchase(db, pur.id)!.status).toBe("paid");
  });

  it("ignores unknown orders", () => {
    expect(settlePayment(db, "NW-R-req_0000000000000000", 99)).toBe("ignored");
    expect(settlePayment(db, "something-else", 99)).toBe("ignored");
  });
});

describe("webhook signature", () => {
  const secret = "s3cret";
  const body = '{"event":"purchase.completed"}';
  const sig = "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex");
  it("accepts the right signature only", () => {
    expect(verifyWebhookSignature(body, sig, secret)).toBe(true);
    expect(verifyWebhookSignature(body + " ", sig, secret)).toBe(false);
    expect(verifyWebhookSignature(body, "sha256=abc", secret)).toBe(false);
    expect(verifyWebhookSignature(body, sig, undefined)).toBe(false);
  });
});

describe("linkify", () => {
  it("splits links out of text without interpreting html", () => {
    expect(linkify("看 https://a.tw/x?y=1 這裡<b>")).toEqual([
      { kind: "text", value: "看 " },
      { kind: "link", value: "https://a.tw/x?y=1" },
      { kind: "text", value: " 這裡<b>" },
    ]);
  });
});
