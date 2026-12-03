import { beforeEach, describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { openDb, type Db } from "@/lib/db";
import { upsertUser } from "@/lib/users";
import {
  categoryCounts,
  claimRequest,
  createRequest,
  getRequest,
  listAll,
  listSimilar,
  markRequestPaid,
  searchOpen,
} from "@/lib/requests";
import { ensureSamples, SAMPLE_USER_ID } from "@/lib/samples";
import { AppError } from "@/lib/rules";

let db: Db;
beforeEach(() => {
  db = openDb(":memory:");
  upsertUser(db, { id: "client", email: "c@x.tw", name: "委託人" });
  upsertUser(db, { id: "worker", email: "w@x.tw", name: "接單人" });
});

function post(title: string, budget: number, category = "research", dueDays = 3) {
  const r = createRequest(db, { clientId: "client", title, budget, allowResale: true, category, dueDays });
  return markRequestPaid(db, r.id);
}

describe("category and due date", () => {
  it("stores the category and wished turnaround", () => {
    const r = post("比較十個開源記帳 App 的功能", 299, "compare", 7);
    expect(r.category).toBe("compare");
    expect(r.due_days).toBe(7);
    expect(r.is_sample).toBe(0);
  });

  it("falls back to other / no rush when missing", () => {
    const r = createRequest(db, { clientId: "client", title: "幫我找一些資料來源", budget: 99, allowResale: true });
    expect(r.category).toBe("other");
    expect(r.due_days).toBe(0);
  });

  it("rejects an unknown category or turnaround", () => {
    expect(() => post("幫我找一些資料來源", 99, "hacking")).toThrow(AppError);
    expect(() => post("幫我找一些資料來源", 99, "research", 5)).toThrow(AppError);
  });
});

describe("searchOpen", () => {
  beforeEach(() => {
    post("整理手搖飲品牌的定價表", 299, "business");
    post("找出 YouTube 上講 Rust 的入門影片", 99, "video");
    post("比較五個 Rust Web 框架", 499, "tech");
  });

  it("matches words in the title", () => {
    expect(searchOpen(db, { q: "Rust" }).map((r) => r.title)).toHaveLength(2);
  });

  it("filters by category and budget", () => {
    expect(searchOpen(db, { category: "video" })).toHaveLength(1);
    expect(searchOpen(db, { min: 200 })).toHaveLength(2);
    expect(searchOpen(db, { min: 200, max: 400 })).toHaveLength(1);
  });

  it("sorts by budget when asked", () => {
    expect(searchOpen(db, { sort: "budget" }).map((r) => r.budget)).toEqual([499, 299, 99]);
  });

  it("treats LIKE wildcards in the query as plain text", () => {
    expect(searchOpen(db, { q: "%" })).toHaveLength(0);
  });

  it("counts open requests per category", () => {
    expect(categoryCounts(db)).toMatchObject({ business: 1, video: 1, tech: 1 });
  });

  it("finds similar requests in the same category", () => {
    const [rust] = searchOpen(db, { category: "tech" });
    post("比較三個 Go Web 框架", 299, "tech");
    expect(listSimilar(db, rust).map((r) => r.title)).toEqual(["比較三個 Go Web 框架"]);
  });
});

describe("sample requests", () => {
  it("seeds once and stays idempotent", () => {
    const first = ensureSamples(db);
    expect(first).toBeGreaterThan(8);
    expect(ensureSamples(db)).toBe(0);
    const open = searchOpen(db, {});
    expect(open.every((r) => r.is_sample === 1 && r.client_id === SAMPLE_USER_ID)).toBe(true);
  });

  it("lists real requests before samples", () => {
    ensureSamples(db);
    const real = post("整理台灣獨立書店清單", 199);
    expect(searchOpen(db, {})[0].id).toBe(real.id);
  });

  it("cannot be claimed", () => {
    ensureSamples(db);
    const sample = searchOpen(db, {})[0];
    expect(() => claimRequest(db, sample.id, "worker")).toThrow(AppError);
    expect(getRequest(db, sample.id)?.status).toBe("open");
  });

  it("stays out of the admin list", () => {
    ensureSamples(db);
    expect(listAll(db)).toHaveLength(0);
  });
});

describe("migration", () => {
  it("adds the new columns to a database made before them", () => {
    const file = `${process.env.TEMP ?? "/tmp"}/newoo-migrate-${Date.now()}.db`;
    const old = new DatabaseSync(file);
    old.exec(`CREATE TABLE requests (id TEXT PRIMARY KEY, client_id TEXT NOT NULL, title TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '', budget INTEGER NOT NULL, allow_resale INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL, worker_id TEXT, claimed_at TEXT, delivery TEXT, delivered_at TEXT, revision_note TEXT,
      revisions INTEGER NOT NULL DEFAULT 0, completed_at TEXT, payment_ref TEXT, paid_at TEXT, product_id TEXT,
      created_at TEXT NOT NULL)`);
    old.exec(`INSERT INTO requests (id, client_id, title, budget, status, created_at) VALUES ('req_old', 'x', 'old one', 99, 'open', '2026-01-01')`);
    old.close();
    const db2 = openDb(file);
    const r = getRequest(db2, "req_old");
    expect(r).toMatchObject({ category: "other", due_days: 0, is_sample: 0 });
    db2.close();
  });
});
