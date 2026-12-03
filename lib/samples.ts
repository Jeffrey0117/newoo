import { type Db, now } from "./db";
import { samples, sampleUser } from "./samples.text";

export const SAMPLE_USER_ID = "newoo-sample";

const sampleId = (i: number) => `req_5a3e${String(i + 1).padStart(12, "0")}`;

/**
 * Put the sample requests on the wall. Idempotent: fixed ids, INSERT OR IGNORE.
 * Samples are labelled in the UI and can never be claimed (see claimRequest).
 * Returns how many were added.
 */
export function ensureSamples(db: Db): number {
  db.prepare(
    `INSERT INTO users (id, email, name, created_at) VALUES (?, '', ?, ?) ON CONFLICT(id) DO NOTHING`
  ).run(SAMPLE_USER_ID, sampleUser.name, now());
  const insert = db.prepare(
    `INSERT OR IGNORE INTO requests
       (id, client_id, title, detail, budget, allow_resale, category, due_days, is_sample, status, created_at)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?, 1, 'open', ?)`
  );
  let added = 0;
  samples.forEach((s, i) => {
    const res = insert.run(sampleId(i), SAMPLE_USER_ID, s.title, s.detail, s.budget, s.category, s.due, now());
    added += Number(res.changes);
  });
  return added;
}
