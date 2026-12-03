import { beforeEach, describe, expect, it } from "vitest";
import { openDb, type Db } from "@/lib/db";
import { upsertUser } from "@/lib/users";
import {
  autoCompleteStale,
  cancelUnpaid,
  claimRequest,
  completeRequest,
  createRequest,
  deliver,
  listOpen,
  markRefunded,
  markRequestPaid,
  releaseClaim,
  requestRevision,
} from "@/lib/requests";
import { canRead, createPurchase, getProduct, markPurchasePaid } from "@/lib/products";
import { balances, listOwed, markUserPaid } from "@/lib/earnings";
import { AppError } from "@/lib/rules";

const DELIVERY = "沈玉琳經典笑話整理：1. 某節目 12:30 …… 2. 某訪談 03:15 …… 共 20 則，附來源連結。";

let db: Db;
beforeEach(() => {
  db = openDb(":memory:");
  upsertUser(db, { id: "client", email: "c@x.tw", name: "委託人" });
  upsertUser(db, { id: "worker", email: "w@x.tw", name: "接單人" });
  upsertUser(db, { id: "buyer", email: "b@x.tw", name: "買家" });
});

function paidRequest(budget = 99, allowResale = true) {
  const r = createRequest(db, {
    clientId: "client",
    title: "整理沈玉琳的經典笑話與影片來源",
    budget,
    allowResale,
  });
  return markRequestPaid(db, r.id);
}

describe("posting a request", () => {
  it("starts unpaid and is not on the board until paid", () => {
    const r = createRequest(db, { clientId: "client", title: "找出柯文哲談能源的影片", budget: 199, allowResale: true });
    expect(r.status).toBe("unpaid");
    expect(listOpen(db)).toHaveLength(0);
    markRequestPaid(db, r.id);
    expect(listOpen(db).map((x) => x.id)).toEqual([r.id]);
  });

  it("rejects budgets under 99 and non-integers", () => {
    expect(() => createRequest(db, { clientId: "client", title: "整理一份東西給我", budget: 98, allowResale: true })).toThrow(AppError);
    expect(() => createRequest(db, { clientId: "client", title: "整理一份東西給我", budget: 99.5, allowResale: true })).toThrow(AppError);
  });

  it("rejects a too-short request", () => {
    expect(() => createRequest(db, { clientId: "client", title: "幫我", budget: 99, allowResale: true })).toThrow(AppError);
  });

  it("paying twice is a no-op", () => {
    const r = paidRequest();
    expect(markRequestPaid(db, r.id).status).toBe("open");
  });

  it("only unpaid requests can be cancelled by the client", () => {
    const r = createRequest(db, { clientId: "client", title: "整理一份東西給我", budget: 99, allowResale: true });
    expect(cancelUnpaid(db, r.id, "client").status).toBe("cancelled");
    const p = paidRequest();
    expect(() => cancelUnpaid(db, p.id, "client")).toThrow(AppError);
  });
});

describe("working a request", () => {
  it("cannot claim your own request or a taken one", () => {
    const r = paidRequest();
    expect(() => claimRequest(db, r.id, "client")).toThrow(AppError);
    claimRequest(db, r.id, "worker");
    expect(() => claimRequest(db, r.id, "buyer")).toThrow(AppError);
  });

  it("limits how many jobs one person holds", () => {
    for (let i = 0; i < 3; i++) claimRequest(db, paidRequest().id, "worker");
    expect(() => claimRequest(db, paidRequest().id, "worker")).toThrow(/最多同時/);
  });

  it("releasing puts it back on the board", () => {
    const r = paidRequest();
    claimRequest(db, r.id, "worker");
    expect(() => releaseClaim(db, r.id, "buyer")).toThrow(AppError);
    expect(releaseClaim(db, r.id, "worker").status).toBe("open");
  });

  it("only the worker can deliver, and it must have substance", () => {
    const r = paidRequest();
    claimRequest(db, r.id, "worker");
    expect(() => deliver(db, r.id, "buyer", DELIVERY)).toThrow(AppError);
    expect(() => deliver(db, r.id, "worker", "太短")).toThrow(AppError);
    expect(deliver(db, r.id, "worker", DELIVERY).status).toBe("delivered");
  });

  it("revisions send it back to the worker, at most twice", () => {
    const r = paidRequest();
    claimRequest(db, r.id, "worker");
    for (let i = 0; i < 2; i++) {
      deliver(db, r.id, "worker", DELIVERY);
      expect(requestRevision(db, r.id, "client", "來源連結要附時間點").status).toBe("claimed");
    }
    deliver(db, r.id, "worker", DELIVERY);
    expect(() => requestRevision(db, r.id, "client", "再改一次")).toThrow(/2 次/);
  });
});

describe("completing and reselling", () => {
  function completed(budget = 199, allowResale = true) {
    const r = paidRequest(budget, allowResale);
    claimRequest(db, r.id, "worker");
    deliver(db, r.id, "worker", DELIVERY);
    return completeRequest(db, r.id, "client");
  }

  it("pays the worker 70% and lists the result for sale", () => {
    const r = completed(199);
    expect(r.status).toBe("completed");
    expect(balances(db, "worker").owed).toBe(139);
    const p = getProduct(db, r.product_id!)!;
    expect(p.price).toBe(199);
    expect(p.content).toBe(DELIVERY);
    expect(p.preview.length).toBeLessThanOrEqual(161);
  });

  it("does not list it when the client said no", () => {
    expect(completed(199, false).product_id).toBeNull();
  });

  it("only the client can accept", () => {
    const r = paidRequest();
    claimRequest(db, r.id, "worker");
    deliver(db, r.id, "worker", DELIVERY);
    expect(() => completeRequest(db, r.id, "worker")).toThrow(AppError);
  });

  it("a resale unlocks the content and pays the creator again, once", () => {
    const r = completed(99);
    const p = getProduct(db, r.product_id!)!;
    expect(canRead(db, p, "buyer")).toBe(false);
    expect(canRead(db, p, "client")).toBe(true);
    expect(canRead(db, p, "worker")).toBe(true);
    const pur = createPurchase(db, p.id, "buyer");
    markPurchasePaid(db, pur.id);
    markPurchasePaid(db, pur.id);
    expect(canRead(db, p, "buyer")).toBe(true);
    expect(getProduct(db, p.id)!.sales).toBe(1);
    expect(balances(db, "worker").owed).toBe(69 + 69);
    expect(() => createPurchase(db, p.id, "buyer")).toThrow(AppError);
  });

  it("admin payout clears what is owed", () => {
    completed(199);
    expect(listOwed(db)).toHaveLength(1);
    expect(markUserPaid(db, "worker")).toBe(139);
    expect(listOwed(db)).toHaveLength(0);
    expect(balances(db, "worker")).toEqual({ owed: 0, paid: 139 });
  });

  it("auto-accepts deliveries ignored for 7 days, not sooner", () => {
    const r = paidRequest(199);
    claimRequest(db, r.id, "worker");
    deliver(db, r.id, "worker", DELIVERY);
    const in6 = new Date(Date.now() + 6 * 86400_000);
    expect(autoCompleteStale(db, in6)).toBe(0);
    const in8 = new Date(Date.now() + 8 * 86400_000);
    expect(autoCompleteStale(db, in8)).toBe(1);
    expect(balances(db, "worker").owed).toBe(139);
  });

  it("completed requests cannot be marked refunded", () => {
    const r = completed();
    expect(() => markRefunded(db, r.id)).toThrow(AppError);
    expect(markRefunded(db, paidRequest().id).status).toBe("refunded");
  });
});
