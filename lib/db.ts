import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { ensureSamples } from "./samples";

export type Db = DatabaseSync;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  payout_info TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS requests (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  budget INTEGER NOT NULL,
  allow_resale INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL,
  worker_id TEXT REFERENCES users(id),
  claimed_at TEXT,
  delivery TEXT,
  delivered_at TEXT,
  revision_note TEXT,
  revisions INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT,
  payment_ref TEXT,
  paid_at TEXT,
  product_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_requests_status ON requests(status);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL UNIQUE REFERENCES requests(id),
  creator_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  preview TEXT NOT NULL,
  content TEXT NOT NULL,
  price INTEGER NOT NULL,
  sales INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS purchases (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  buyer_id TEXT NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL,
  status TEXT NOT NULL,
  payment_ref TEXT,
  created_at TEXT NOT NULL,
  paid_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_purchases_buyer ON purchases(buyer_id);

CREATE TABLE IF NOT EXISTS earnings (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL,
  source TEXT NOT NULL,
  ref_id TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  paid_at TEXT,
  UNIQUE(source, ref_id)
);

CREATE TABLE IF NOT EXISTS material (
  id TEXT PRIMARY KEY CHECK (id = 'main'),
  title TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  published INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS affiliates (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  code TEXT NOT NULL UNIQUE,
  clicks INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS material_orders (
  id TEXT PRIMARY KEY,
  buyer_id TEXT NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL,
  affiliate_id TEXT REFERENCES users(id),
  commission INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  payment_ref TEXT,
  created_at TEXT NOT NULL,
  paid_at TEXT,
  refunded_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_material_orders_buyer ON material_orders(buyer_id);
CREATE INDEX IF NOT EXISTS idx_material_orders_affiliate ON material_orders(affiliate_id);

-- Someone offering to take a request; the client picks one (status pending|picked|withdrawn|released).
CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES requests(id),
  worker_id TEXT NOT NULL REFERENCES users(id),
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(request_id, worker_id)
);
CREATE INDEX IF NOT EXISTS idx_applications_worker ON applications(worker_id, status);

-- The conversation between a client and the worker on one request: one thread per (request, worker).
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES requests(id),
  worker_id TEXT NOT NULL REFERENCES users(id),
  sender_id TEXT NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_thread ON messages(request_id, worker_id, created_at);

-- When each person last read a request's conversation, and when we last mailed them about it.
CREATE TABLE IF NOT EXISTS thread_seen (
  request_id TEXT NOT NULL REFERENCES requests(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  seen_at TEXT,
  notified_at TEXT,
  PRIMARY KEY (request_id, user_id)
);
`;

export function openDb(file: string): Db {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

/** Columns added after launch. ADD COLUMN only, so it is safe to run on every start. */
const ADDED_COLUMNS: Record<string, Record<string, string>> = {
  requests: {
    category: "TEXT NOT NULL DEFAULT 'other'",
    due_days: "INTEGER NOT NULL DEFAULT 0",
    is_sample: "INTEGER NOT NULL DEFAULT 0",
  },
  // When an earning may be paid out; NULL = straight away.
  earnings: { available_at: "TEXT" },
};

function migrate(db: DatabaseSync): void {
  for (const [table, cols] of Object.entries(ADDED_COLUMNS)) {
    const have = new Set((db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name));
    for (const [name, def] of Object.entries(cols)) {
      if (!have.has(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${def}`);
    }
  }
}

// Next.js compiles route handlers and server actions into separate bundles;
// keep one connection on globalThis so they all share it.
const g = globalThis as { __newooDb?: Db };

export function getDb(): Db {
  if (!g.__newooDb) {
    const file = process.env.NEWOO_DB_PATH || path.join(process.cwd(), "data", "newoo.db");
    g.__newooDb = openDb(file);
    if (process.env.NEWOO_SAMPLES !== "off") ensureSamples(g.__newooDb);
  }
  return g.__newooDb;
}

export function now(): string {
  return new Date().toISOString();
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

/** Run fn inside a transaction; rolls back on throw. */
export function tx<T>(db: Db, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const out = fn();
    db.exec("COMMIT");
    return out;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
