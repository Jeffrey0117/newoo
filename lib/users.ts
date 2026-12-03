import { type Db, now } from "./db";

export interface User {
  id: string;
  email: string;
  name: string;
  payout_info: string;
  created_at: string;
}

export function upsertUser(db: Db, u: { id: string; email: string; name: string }): User {
  db.prepare(
    `INSERT INTO users (id, email, name, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET email = excluded.email, name = excluded.name`
  ).run(u.id, u.email, u.name, now());
  return getUser(db, u.id)!;
}

export function getUser(db: Db, id: string): User | null {
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  return row ? ({ ...row } as unknown as User) : null;
}

export function setPayoutInfo(db: Db, id: string, info: string): void {
  db.prepare("UPDATE users SET payout_info = ? WHERE id = ?").run(info.trim().slice(0, 500), id);
}
