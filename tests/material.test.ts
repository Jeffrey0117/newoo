import { beforeEach, describe, expect, it } from "vitest";
import { openDb, type Db } from "@/lib/db";
import { upsertUser } from "@/lib/users";
import {
  affiliateStats,
  applyAffiliate,
  findByCode,
  generateCode,
  normalizeCode,
  recordClick,
} from "@/lib/affiliates";
import {
  createMaterialOrder,
  getOrder,
  markOrderPaid,
  ownsMaterial,
  refundOrder,
  saveMaterial,
} from "@/lib/material";
import { affiliateTable, materialDashboard } from "@/lib/material-stats";
import { balances, getEarning, listOwed, markUserPaid, recordEarning } from "@/lib/earnings";
import { orderIdFor, parseOrderId } from "@/lib/payments";
import { settlePayment } from "@/lib/settle";
import { AFFILIATE_COMMISSION, AppError, MATERIAL_PRICE } from "@/lib/rules";

const DAY = 24 * 60 * 60 * 1000;
const later = (days: number) => new Date(Date.now() + days * DAY);

let db: Db;
beforeEach(() => {
  db = openDb(":memory:");
  for (const id of ["buyer", "buyer2", "buyer3", "promoter"]) upsertUser(db, { id, email: `${id}@x.tw`, name: id });
});

function publish() {
  saveMaterial(db, { title: "切版入門教材", summary: "從零切一個頁面", content: "第一章 …… 完整內容", published: true });
}

/** A paid order through the webhook path, as PayGate would send it. */
function paidOrder(buyer: string, ref: string | null) {
  const o = createMaterialOrder(db, buyer, ref);
  expect(settlePayment(db, orderIdFor.material(o.id), MATERIAL_PRICE)).toBe("paid");
  return getOrder(db, o.id)!;
}

describe("the material (A1)", () => {
  it("cannot be ordered before it is published", () => {
    expect(() => createMaterialOrder(db, "buyer", null)).toThrow(AppError);
  });

  it("cannot be published without a title and content", () => {
    expect(() => saveMaterial(db, { title: "", summary: "", content: "", published: true })).toThrow(AppError);
    saveMaterial(db, { title: "草稿", summary: "", content: "", published: false });
  });
});

describe("orders (A2, A3, A4, A10)", () => {
  beforeEach(publish);

  it("always costs the server price", () => {
    const o = createMaterialOrder(db, "buyer", null);
    expect(o.amount).toBe(99);
    expect(o.commission).toBe(0);
    expect(o.status).toBe("pending");
  });

  it("opens only when the paid amount matches the order", () => {
    const o = createMaterialOrder(db, "buyer", null);
    expect(settlePayment(db, orderIdFor.material(o.id), 1)).toBe("amount_mismatch");
    expect(ownsMaterial(db, "buyer")).toBe(false);
    expect(settlePayment(db, orderIdFor.material(o.id), 99)).toBe("paid");
    expect(ownsMaterial(db, "buyer")).toBe(true);
  });

  it("gives access only to the buyer, and takes it back on refund", () => {
    const o = paidOrder("buyer", null);
    expect(ownsMaterial(db, "buyer2")).toBe(false);
    expect(ownsMaterial(db, null)).toBe(false);
    refundOrder(db, o.id);
    expect(ownsMaterial(db, "buyer")).toBe(false);
  });

  it("does not sell twice to an owner, but sells again after a refund", () => {
    const o = paidOrder("buyer", null);
    expect(() => createMaterialOrder(db, "buyer", null)).toThrow(AppError);
    refundOrder(db, o.id);
    expect(createMaterialOrder(db, "buyer", null).status).toBe("pending");
  });

  it("a payment callback after a refund grants nothing", () => {
    const o = paidOrder("buyer", null);
    refundOrder(db, o.id);
    expect(settlePayment(db, orderIdFor.material(o.id), 99)).toBe("ignored");
    expect(getOrder(db, o.id)!.status).toBe("refunded");
    expect(ownsMaterial(db, "buyer")).toBe(false);
  });

  it("cannot refund an unpaid order; refunding twice is a no-op", () => {
    const o = createMaterialOrder(db, "buyer", null);
    expect(() => refundOrder(db, o.id)).toThrow(AppError);
    const p = paidOrder("buyer2", null);
    refundOrder(db, p.id);
    expect(refundOrder(db, p.id).status).toBe("refunded");
  });

  it("order ids round-trip", () => {
    expect(parseOrderId(orderIdFor.material("mor_0123456789abcdef"))).toEqual({
      kind: "material",
      id: "mor_0123456789abcdef",
    });
    expect(settlePayment(db, "NW-M-mor_0000000000000000", 99)).toBe("ignored");
  });
});

describe("affiliates (A5, A6)", () => {
  it("applying is instant and gives one stable code", () => {
    const a = applyAffiliate(db, "promoter");
    expect(a.code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    expect(applyAffiliate(db, "promoter").code).toBe(a.code);
  });

  it("codes are unique: a taken code is drawn again", () => {
    const first = applyAffiliate(db, "promoter", () => "AAAAAAAA");
    const draws = ["AAAAAAAA", "AAAAAAAA", "BBBBBBBB"];
    const second = applyAffiliate(db, "buyer", () => draws.shift()!);
    expect(first.code).toBe("AAAAAAAA");
    expect(second.code).toBe("BBBBBBBB");
  });

  it("many codes never collide", () => {
    const seen = new Set(Array.from({ length: 2000 }, generateCode));
    expect(seen.size).toBe(2000);
  });

  it("normalizes what people type and rejects junk", () => {
    expect(normalizeCode(" abcdefgh ")).toBe("ABCDEFGH");
    expect(normalizeCode("ABCDEFG0")).toBeNull();
    expect(normalizeCode("x' OR 1=1")).toBeNull();
    expect(normalizeCode(undefined)).toBeNull();
  });

  it("counts clicks only for real codes", () => {
    const a = applyAffiliate(db, "promoter");
    expect(recordClick(db, a.code.toLowerCase())?.clicks).toBe(1);
    expect(recordClick(db, "ZZZZZZZZ")).toBeNull();
    expect(findByCode(db, a.code)!.clicks).toBe(1);
  });
});

describe("attribution and commission (A7, A8)", () => {
  beforeEach(publish);

  it("credits the affiliate whose code the buyer came through", () => {
    const { code } = applyAffiliate(db, "promoter");
    const o = createMaterialOrder(db, "buyer", code);
    expect(o.affiliate_id).toBe("promoter");
    expect(o.commission).toBe(AFFILIATE_COMMISSION);
  });

  it("no commission for your own code or an unknown code", () => {
    const { code } = applyAffiliate(db, "promoter");
    applyAffiliate(db, "buyer");
    expect(createMaterialOrder(db, "promoter", code).commission).toBe(0);
    expect(createMaterialOrder(db, "buyer", "ZZZZZZZZ").affiliate_id).toBeNull();
  });

  it("books 50 on payment, once, held for 14 days before payout", () => {
    const { code } = applyAffiliate(db, "promoter");
    const o = paidOrder("buyer", code);
    settlePayment(db, orderIdFor.material(o.id), 99); // webhook retried
    paidOrder("buyer2", code);
    expect(balances(db, "promoter").owed).toBe(100);
    expect(listOwed(db, later(13))).toHaveLength(0);
    expect(listOwed(db, later(15))).toEqual([expect.objectContaining({ user_id: "promoter", owed: 100 })]);
    expect(markUserPaid(db, "promoter", later(15))).toBe(100);
    expect(balances(db, "promoter")).toEqual({ owed: 0, paid: 100 });
  });

  it("no commission for an unattributed sale", () => {
    paidOrder("buyer", null);
    expect(balances(db, "promoter").owed).toBe(0);
  });
});

describe("payout minimum", () => {
  beforeEach(publish);

  it("a commission balance under 100 rolls over to the next payout", () => {
    const { code } = applyAffiliate(db, "promoter");
    paidOrder("buyer", code);
    expect(listOwed(db, later(15))).toHaveLength(0);
    expect(() => markUserPaid(db, "promoter", later(15))).toThrow(AppError);
    paidOrder("buyer2", code);
    expect(markUserPaid(db, "promoter", later(30))).toBe(100);
  });

  it("creator fees still pay out at any amount", () => {
    recordEarning(db, { userId: "promoter", amount: 69, source: "sale", refId: "pur_x" });
    expect(listOwed(db)).toEqual([expect.objectContaining({ owed: 69 })]);
    expect(markUserPaid(db, "promoter")).toBe(69);
  });
});

describe("refunds reverse commission (A9)", () => {
  beforeEach(publish);

  it("before payout: the commission is voided", () => {
    const { code } = applyAffiliate(db, "promoter");
    const o = paidOrder("buyer", code);
    paidOrder("buyer2", code);
    refundOrder(db, o.id);
    expect(getEarning(db, "affiliate", o.id)!.status).toBe("void");
    expect(balances(db, "promoter").owed).toBe(50);
    expect(listOwed(db, later(15))).toHaveLength(0);
  });

  it("after payout: a -50 entry is deducted from the next payout", () => {
    const { code } = applyAffiliate(db, "promoter");
    const first = paidOrder("buyer", code);
    paidOrder("buyer2", code);
    markUserPaid(db, "promoter", later(15));
    refundOrder(db, first.id);
    expect(getEarning(db, "affiliate_reversal", first.id)!.amount).toBe(-50);
    expect(listOwed(db, later(15))).toHaveLength(0);
    for (const b of ["buyer3", "b4", "b5"]) {
      upsertUser(db, { id: b, email: `${b}@x.tw`, name: b });
      paidOrder(b, code);
    }
    // 150 earned again, minus the 50 taken back.
    expect(listOwed(db, later(30))[0].owed).toBe(100);
    expect(markUserPaid(db, "promoter", later(30))).toBe(100);
    expect(balances(db, "promoter")).toEqual({ owed: 0, paid: 200 });
  });

  it("a payout skips commission still on hold", () => {
    const { code } = applyAffiliate(db, "promoter");
    paidOrder("buyer", code);
    paidOrder("buyer2", code);
    const o = createMaterialOrder(db, "buyer3", code);
    markOrderPaid(db, o.id, later(10)); // payable from day 24
    expect(markUserPaid(db, "promoter", later(15))).toBe(100);
    expect(balances(db, "promoter").owed).toBe(50);
  });
});

describe("dashboard (A11)", () => {
  beforeEach(publish);

  it("matches the orders and the ledger", () => {
    const { code } = applyAffiliate(db, "promoter");
    recordClick(db, code);
    recordClick(db, code);
    const a = paidOrder("buyer", code);
    paidOrder("buyer2", code);
    paidOrder("buyer3", null);
    createMaterialOrder(db, "promoter", null); // pending: not a sale
    refundOrder(db, a.id);

    const d = materialDashboard(db);
    expect(d).toEqual({
      sold: 3,
      refunded: 1,
      revenue: 198,
      referred: 2,
      affiliates: 1,
      clicks: 2,
      commission: { holding: 50, payable: 0, paid: 0, reversed: 50 },
    });
    expect(affiliateStats(db, "promoter")).toEqual({
      clicks: 2,
      orders: 2,
      refunded: 1,
      holding: 50,
      payable: 0,
      paid: 0,
      reversed: 50,
    });
    expect(affiliateTable(db)).toEqual([
      expect.objectContaining({ code, clicks: 2, orders: 2, refunded: 1, earned: 50 }),
    ]);
  });
});
