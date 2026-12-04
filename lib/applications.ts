import { type Db, newId, now, tx } from "./db";
import { assignWorker, getRequest, type InfoRequest } from "./requests";
import { APPLY_NOTE_MAX, AppError, MAX_ACTIVE_CLAIMS, MAX_PENDING_APPLICATIONS } from "./rules";

/**
 * Taking a request is an application the client picks from, not first come first served.
 * pending → picked (job starts) → released (worker gave it back); pending → withdrawn.
 */
export type ApplicationStatus = "pending" | "picked" | "withdrawn" | "released";

export interface Application {
  id: string;
  request_id: string;
  worker_id: string;
  note: string;
  status: ApplicationStatus;
  created_at: string;
}

const row = (r: unknown) => ({ ...(r as object) }) as Application;

export function getApplication(db: Db, id: string): Application | null {
  const r = db.prepare("SELECT * FROM applications WHERE id = ?").get(id);
  return r ? row(r) : null;
}

function findOwn(db: Db, requestId: string, workerId: string): Application | null {
  const r = db.prepare("SELECT * FROM applications WHERE request_id = ? AND worker_id = ?").get(requestId, workerId);
  return r ? row(r) : null;
}

function pendingCount(db: Db, workerId: string): number {
  const r = db.prepare("SELECT COUNT(*) AS n FROM applications WHERE worker_id = ? AND status = 'pending'").get(workerId) as {
    n: number;
  };
  return Number(r.n);
}

function mustBeOpen(r: InfoRequest | null, workerId: string): InfoRequest {
  if (!r) throw new AppError("找不到這張需求單");
  if (r.is_sample) throw new AppError("這是範例委託，不能應徵");
  if (r.client_id === workerId) throw new AppError("不能應徵自己發的單");
  if (r.status !== "open") throw new AppError("這張單已經有人接了");
  return r;
}

export function applyTo(db: Db, requestId: string, workerId: string, note: string): Application {
  const text = String(note ?? "").trim();
  if (text.length > APPLY_NOTE_MAX) throw new AppError(`應徵附言請在 ${APPLY_NOTE_MAX} 字以內`);
  return tx(db, () => {
    mustBeOpen(getRequest(db, requestId), workerId);
    const mine = findOwn(db, requestId, workerId);
    if (mine?.status === "pending" || mine?.status === "picked") throw new AppError("你已經應徵過這張單了");
    if (mine?.status === "released") throw new AppError("你放回過這張單，不能再應徵");
    if (pendingCount(db, workerId) >= MAX_PENDING_APPLICATIONS) {
      throw new AppError(`最多同時應徵 ${MAX_PENDING_APPLICATIONS} 張，先撤回幾張或等結果`);
    }
    if (mine) {
      db.prepare("UPDATE applications SET status = 'pending', note = ?, created_at = ? WHERE id = ?").run(text, now(), mine.id);
      return getApplication(db, mine.id)!;
    }
    const id = newId("app");
    db.prepare(
      "INSERT INTO applications (id, request_id, worker_id, note, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)"
    ).run(id, requestId, workerId, text, now());
    return getApplication(db, id)!;
  });
}

export function withdraw(db: Db, requestId: string, workerId: string): Application {
  const mine = findOwn(db, requestId, workerId);
  if (!mine || mine.status !== "pending") throw new AppError("你沒有在應徵這張單");
  db.prepare("UPDATE applications SET status = 'withdrawn' WHERE id = ?").run(mine.id);
  return getApplication(db, mine.id)!;
}

/** The client chooses who does the job. The request starts right away. */
export function pickApplicant(db: Db, requestId: string, clientId: string, applicationId: string): InfoRequest {
  return tx(db, () => {
    const r = getRequest(db, requestId);
    if (!r || r.client_id !== clientId) throw new AppError("這不是你的需求單");
    const a = getApplication(db, applicationId);
    if (!a || a.request_id !== requestId || a.status !== "pending") throw new AppError("這個人沒有在應徵這張單");
    const started = assignWorker(db, requestId, a.worker_id, `他手上已經有 ${MAX_ACTIVE_CLAIMS} 張單在做，請挑別人或晚點再挑`);
    db.prepare("UPDATE applications SET status = 'picked' WHERE id = ?").run(a.id);
    return started;
  });
}

export function applicantCount(db: Db, requestId: string): number {
  const r = db.prepare("SELECT COUNT(*) AS n FROM applications WHERE request_id = ? AND status = 'pending'").get(requestId) as {
    n: number;
  };
  return Number(r.n);
}

export interface Applicant extends Application {
  name: string;
  /** Jobs this person has finished on newoo, so the client has something to go on. */
  completed: number;
}

export function listApplicants(db: Db, requestId: string): Applicant[] {
  return db
    .prepare(
      `SELECT a.*, u.name,
         (SELECT COUNT(*) FROM requests x WHERE x.worker_id = a.worker_id AND x.status = 'completed') AS completed
       FROM applications a JOIN users u ON u.id = a.worker_id
       WHERE a.request_id = ? AND a.status = 'pending' ORDER BY a.created_at`
    )
    .all(requestId)
    .map((r) => ({ ...(r as unknown as Applicant), completed: Number(r.completed) }));
}

export function myApplication(db: Db, requestId: string, workerId: string): Application | null {
  return findOwn(db, requestId, workerId);
}

export interface MyApplication extends Application {
  title: string;
  budget: number;
}

/** Requests I am waiting to be picked for. */
export function listMyApplications(db: Db, workerId: string): MyApplication[] {
  return db
    .prepare(
      `SELECT a.*, r.title, r.budget FROM applications a JOIN requests r ON r.id = a.request_id
       WHERE a.worker_id = ? AND a.status = 'pending' AND r.status = 'open' ORDER BY a.created_at DESC`
    )
    .all(workerId)
    .map((r) => ({ ...(r as unknown as MyApplication) }));
}
