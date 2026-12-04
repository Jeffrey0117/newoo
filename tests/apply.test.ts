import { beforeEach, describe, expect, it } from "vitest";
import { openDb, type Db } from "@/lib/db";
import { upsertUser } from "@/lib/users";
import { createRequest, deliver, getRequest, markRequestPaid, releaseClaim, completeRequest } from "@/lib/requests";
import {
  applicantCount,
  applyTo,
  getApplication,
  listApplicants,
  listMyApplications,
  pickApplicant,
  withdraw,
} from "@/lib/applications";
import { claimNotice, listThread, markSeen, sendMessage, threadOpen, unreadCount } from "@/lib/messages";
import { ensureSamples } from "@/lib/samples";
import { AppError, MAX_PENDING_APPLICATIONS } from "@/lib/rules";

let db: Db;
beforeEach(() => {
  db = openDb(":memory:");
  for (const id of ["client", "w1", "w2", "w3", "other"]) upsertUser(db, { id, email: `${id}@x.tw`, name: id });
});

function paidRequest(clientId = "client") {
  const r = createRequest(db, { clientId, title: "整理達康的段子，照影片順序", budget: 99, allowResale: false });
  return markRequestPaid(db, r.id);
}

/** A request with w1 picked and working on it. */
function picked() {
  const r = paidRequest();
  const a = applyTo(db, r.id, "w1", "我三天內交");
  pickApplicant(db, r.id, "client", a.id);
  return getRequest(db, r.id)!;
}

describe("applying (B1, B2)", () => {
  it("records an application with its note; the request stays open", () => {
    const r = paidRequest();
    const a = applyTo(db, r.id, "w1", "  我做過類似的整理  ");
    expect(a).toMatchObject({ request_id: r.id, worker_id: "w1", note: "我做過類似的整理", status: "pending" });
    expect(getRequest(db, r.id)!.status).toBe("open");
    expect(applicantCount(db, r.id)).toBe(1);
  });

  it("refuses samples, your own request, requests not open, and applying twice", () => {
    ensureSamples(db);
    const sample = db.prepare("SELECT id FROM requests WHERE is_sample = 1 LIMIT 1").get() as { id: string };
    expect(() => applyTo(db, sample.id, "w1", "")).toThrow(AppError);
    const r = paidRequest();
    expect(() => applyTo(db, r.id, "client", "")).toThrow(AppError);
    applyTo(db, r.id, "w1", "");
    expect(() => applyTo(db, r.id, "w1", "")).toThrow(/應徵過/);
    const unpaid = createRequest(db, { clientId: "client", title: "還沒付款的需求單", budget: 99, allowResale: false });
    expect(() => applyTo(db, unpaid.id, "w1", "")).toThrow(AppError);
  });

  it("caps a note at 300 characters", () => {
    const r = paidRequest();
    expect(() => applyTo(db, r.id, "w1", "字".repeat(301))).toThrow(AppError);
  });

  it(`caps pending applications at ${MAX_PENDING_APPLICATIONS}`, () => {
    for (let i = 0; i < MAX_PENDING_APPLICATIONS; i++) applyTo(db, paidRequest().id, "w1", "");
    expect(() => applyTo(db, paidRequest().id, "w1", "")).toThrow(/最多同時應徵/);
  });

  it("withdrawing frees the slot and you can apply again", () => {
    const r = paidRequest();
    applyTo(db, r.id, "w1", "第一次");
    withdraw(db, r.id, "w1");
    expect(applicantCount(db, r.id)).toBe(0);
    expect(applyTo(db, r.id, "w1", "第二次")).toMatchObject({ status: "pending", note: "第二次" });
  });

  it("lists my pending applications with the request title", () => {
    const r = paidRequest();
    applyTo(db, r.id, "w1", "");
    expect(listMyApplications(db, "w1")).toEqual([expect.objectContaining({ request_id: r.id, title: r.title })]);
  });
});

describe("picking (B3, B4, B5)", () => {
  it("only the client picks, and only someone who applied to this request", () => {
    const r = paidRequest();
    const a = applyTo(db, r.id, "w1", "");
    const elsewhere = applyTo(db, paidRequest().id, "w2", "");
    expect(() => pickApplicant(db, r.id, "other", a.id)).toThrow(AppError);
    expect(() => pickApplicant(db, r.id, "client", elsewhere.id)).toThrow(AppError);
    withdraw(db, r.id, "w1");
    expect(() => pickApplicant(db, r.id, "client", a.id)).toThrow(AppError);
  });

  it("picking starts the job for that person and closes the request to others", () => {
    const r = paidRequest();
    const a1 = applyTo(db, r.id, "w1", "");
    const a2 = applyTo(db, r.id, "w2", "");
    const after = pickApplicant(db, r.id, "client", a2.id);
    expect(after).toMatchObject({ status: "claimed", worker_id: "w2" });
    expect(getApplication(db, a2.id)!.status).toBe("picked");
    expect(() => pickApplicant(db, r.id, "client", a1.id)).toThrow(AppError);
    expect(() => applyTo(db, r.id, "w3", "")).toThrow(AppError);
  });

  it("will not hand a fourth job to someone already working on three", () => {
    for (let i = 0; i < 3; i++) {
      const x = paidRequest();
      pickApplicant(db, x.id, "client", applyTo(db, x.id, "w1", "").id);
    }
    const r = paidRequest();
    const a = applyTo(db, r.id, "w1", "");
    expect(() => pickApplicant(db, r.id, "client", a.id)).toThrow(/手上已經有/);
    expect(getRequest(db, r.id)!.status).toBe("open");
    expect(getApplication(db, a.id)!.status).toBe("pending");
  });

  it("after the worker gives it back, the client can pick someone else; the quitter cannot reapply", () => {
    const r = paidRequest();
    const a1 = applyTo(db, r.id, "w1", "");
    const a2 = applyTo(db, r.id, "w2", "");
    pickApplicant(db, r.id, "client", a1.id);
    releaseClaim(db, r.id, "w1");
    expect(getRequest(db, r.id)!.status).toBe("open");
    expect(getApplication(db, a1.id)!.status).toBe("released");
    expect(listApplicants(db, r.id).map((x) => x.worker_id)).toEqual(["w2"]);
    expect(() => applyTo(db, r.id, "w1", "")).toThrow(/放回過/);
    expect(pickApplicant(db, r.id, "client", a2.id).worker_id).toBe("w2");
  });

  it("lists applicants with their name and how many jobs they have finished", () => {
    const done = paidRequest();
    pickApplicant(db, done.id, "client", applyTo(db, done.id, "w1", "").id);
    deliver(db, done.id, "w1", "達康段子整理：第一則 xxxxx 第二則 xxxxx，共二十則，附連結。");
    completeRequest(db, done.id, "client");
    const r = paidRequest();
    applyTo(db, r.id, "w1", "做過一張");
    applyTo(db, r.id, "w2", "");
    expect(listApplicants(db, r.id)).toEqual([
      expect.objectContaining({ worker_id: "w1", name: "w1", note: "做過一張", completed: 1 }),
      expect.objectContaining({ worker_id: "w2", completed: 0 }),
    ]);
  });
});

describe("the conversation (B6, B7, B8)", () => {
  it("is open only between client and the picked worker while the job runs", () => {
    const open = paidRequest();
    expect(threadOpen(open)).toBe(false);
    expect(() => sendMessage(db, open.id, "client", "在嗎")).toThrow(AppError);
    const r = picked();
    expect(threadOpen(r)).toBe(true);
    sendMessage(db, r.id, "client", "Shorts 也要算");
    sendMessage(db, r.id, "w1", "好，我一起整理");
    expect(() => sendMessage(db, r.id, "other", "我也要講")).toThrow(AppError);
    expect(listThread(db, r).map((m) => [m.sender_id, m.body])).toEqual([
      ["client", "Shorts 也要算"],
      ["w1", "好，我一起整理"],
    ]);
  });

  it("stays readable but closed once completed", () => {
    const r = picked();
    sendMessage(db, r.id, "client", "麻煩了");
    deliver(db, r.id, "w1", "達康段子整理：第一則 xxxxx 第二則 xxxxx，共二十則，附連結。");
    sendMessage(db, r.id, "w1", "交件了");
    const done = completeRequest(db, r.id, "client");
    expect(threadOpen(done)).toBe(false);
    expect(() => sendMessage(db, r.id, "client", "謝謝")).toThrow(AppError);
    expect(listThread(db, done)).toHaveLength(2);
  });

  it("a new worker does not see the previous worker's conversation", () => {
    const r = paidRequest();
    const a1 = applyTo(db, r.id, "w1", "");
    const a2 = applyTo(db, r.id, "w2", "");
    pickApplicant(db, r.id, "client", a1.id);
    sendMessage(db, r.id, "w1", "我是 w1");
    releaseClaim(db, r.id, "w1");
    const now = pickApplicant(db, r.id, "client", a2.id);
    expect(listThread(db, now)).toEqual([]);
    sendMessage(db, r.id, "w2", "我是 w2");
    expect(listThread(db, now).map((m) => m.body)).toEqual(["我是 w2"]);
  });

  it("accepts 1 to 1000 characters", () => {
    const r = picked();
    expect(() => sendMessage(db, r.id, "client", "   ")).toThrow(AppError);
    expect(() => sendMessage(db, r.id, "client", "字".repeat(1001))).toThrow(AppError);
    expect(sendMessage(db, r.id, "client", "字".repeat(1000)).body).toHaveLength(1000);
  });
});

describe("unread and e-mail notices (B9)", () => {
  it("counts the other side's messages since I last looked", () => {
    const r = picked();
    sendMessage(db, r.id, "client", "一");
    sendMessage(db, r.id, "client", "二");
    expect(unreadCount(db, r, "w1")).toBe(2);
    expect(unreadCount(db, r, "client")).toBe(0);
    markSeen(db, r.id, "w1");
    expect(unreadCount(db, r, "w1")).toBe(0);
  });

  it("mails once per unread batch, again only after they have read", () => {
    const r = picked();
    sendMessage(db, r.id, "client", "一");
    expect(claimNotice(db, r.id, "w1")).toBe(true);
    sendMessage(db, r.id, "client", "二");
    expect(claimNotice(db, r.id, "w1")).toBe(false);
    markSeen(db, r.id, "w1", new Date(Date.now() + 1000));
    sendMessage(db, r.id, "client", "三");
    expect(claimNotice(db, r.id, "w1")).toBe(true);
  });
});
