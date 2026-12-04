"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser, type SessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { notify } from "@/lib/mail";
import { checkoutRequest } from "@/lib/settle";
import { LOGIN_REQUIRED, toState, type ActionState } from "@/lib/action-state";
import { applyTo, pickApplicant, withdraw } from "@/lib/applications";
import { claimNotice, sendMessage } from "@/lib/messages";
import {
  cancelUnpaid,
  completeRequest,
  createRequest,
  deliver,
  getRequest,
  releaseClaim,
  requestRevision,
} from "@/lib/requests";
import { getUser } from "@/lib/users";
import { AppError } from "@/lib/rules";

const str = (f: FormData, k: string) => String(f.get(k) ?? "");

function emailOf(id: string | null): string {
  return id ? (getUser(getDb(), id)?.email ?? "") : "";
}

async function withUser(fn: (u: SessionUser) => Promise<string | void> | string | void): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return LOGIN_REQUIRED;
  let target: string | void;
  try {
    target = await fn(user);
  } catch (e) {
    return toState(e);
  }
  if (target) redirect(target);
  return null;
}

export async function postRequest(_: ActionState, f: FormData): Promise<ActionState> {
  return withUser(async (u) => {
    const db = getDb();
    const r = createRequest(db, {
      clientId: u.id,
      title: str(f, "title"),
      detail: str(f, "detail"),
      budget: Number(str(f, "budget")),
      allowResale: f.get("allowResale") === "on",
      category: str(f, "category"),
      dueDays: Number(str(f, "dueDays") || 0),
    });
    return checkoutRequest(db, r, u.email);
  });
}

export async function payRequest(_: ActionState, f: FormData): Promise<ActionState> {
  return withUser(async (u) => {
    const db = getDb();
    const r = getRequest(db, str(f, "id"));
    if (!r || r.client_id !== u.id) throw new AppError("找不到這張需求單");
    return checkoutRequest(db, r, u.email);
  });
}

export async function cancelRequest(_: ActionState, f: FormData): Promise<ActionState> {
  return withUser((u) => {
    cancelUnpaid(getDb(), str(f, "id"), u.id);
    return "/me";
  });
}

export async function apply(_: ActionState, f: FormData): Promise<ActionState> {
  return withUser((u) => {
    const db = getDb();
    const id = str(f, "id");
    applyTo(db, id, u.id, str(f, "note"));
    const r = getRequest(db, id)!;
    notify(emailOf(r.client_id), "有人應徵你的委託", `「${r.title}」有人應徵了，去看看挑一位開工。`, `/requests/${r.id}`);
    revalidatePath(`/requests/${id}`);
    return `/requests/${id}`;
  });
}

export async function withdrawApplication(_: ActionState, f: FormData): Promise<ActionState> {
  return withUser((u) => {
    const id = str(f, "id");
    withdraw(getDb(), id, u.id);
    revalidatePath(`/requests/${id}`);
    return `/requests/${id}`;
  });
}

export async function pick(_: ActionState, f: FormData): Promise<ActionState> {
  return withUser((u) => {
    const r = pickApplicant(getDb(), str(f, "id"), u.id, str(f, "application"));
    notify(emailOf(r.worker_id), "你被選中了", `「${r.title}」的委託人選了你，可以開工了。有問題直接在案子頁的對話裡問。`, `/requests/${r.id}`);
    revalidatePath("/requests");
    return `/requests/${r.id}`;
  });
}

export async function release(_: ActionState, f: FormData): Promise<ActionState> {
  return withUser((u) => {
    const r = releaseClaim(getDb(), str(f, "id"), u.id);
    notify(emailOf(r.client_id), "接單人放回了委託", `「${r.title}」的接單人做不了，已放回需求牆。可以從其他應徵的人裡再挑一位。`, `/requests/${r.id}`);
    revalidatePath(`/requests/${r.id}`);
    return `/requests/${r.id}`;
  });
}

export type SendResult = { ok: true } | { ok: false; error: string; login?: boolean };

/** Called from the conversation box; the box refreshes itself, so nothing is redirected. */
export async function postMessage(requestId: string, body: string): Promise<SendResult> {
  const u = await getCurrentUser();
  if (!u) return { ok: false, error: "請先登入", login: true };
  try {
    const db = getDb();
    sendMessage(db, requestId, u.id, body);
    const r = getRequest(db, requestId)!;
    const to = u.id === r.client_id ? r.worker_id : r.client_id;
    if (to && claimNotice(db, r.id, to)) {
      notify(emailOf(to), "你有新訊息", `「${r.title}」有新的對話訊息。`, `/requests/${r.id}#chat`);
    }
    return { ok: true };
  } catch (e) {
    const s = toState(e);
    return { ok: false, error: s?.error ?? "系統忙碌，請稍後再試" };
  }
}

export async function submitDelivery(_: ActionState, f: FormData): Promise<ActionState> {
  return withUser((u) => {
    const r = deliver(getDb(), str(f, "id"), u.id, str(f, "content"));
    notify(emailOf(r.client_id), "成果交件了", `「${r.title}」的成果已經交件，去看看，滿意就按驗收。`, `/requests/${r.id}`);
    revalidatePath(`/requests/${r.id}`);
    return `/requests/${r.id}`;
  });
}

export async function askRevision(_: ActionState, f: FormData): Promise<ActionState> {
  return withUser((u) => {
    const r = requestRevision(getDb(), str(f, "id"), u.id, str(f, "note"));
    notify(emailOf(r.worker_id), "委託人請你修改", `「${r.title}」被退回修改：${r.revision_note}`, `/requests/${r.id}`);
    revalidatePath(`/requests/${r.id}`);
    return `/requests/${r.id}`;
  });
}

export async function accept(_: ActionState, f: FormData): Promise<ActionState> {
  return withUser((u) => {
    const r = completeRequest(getDb(), str(f, "id"), u.id);
    notify(emailOf(r.worker_id), "驗收通過", `「${r.title}」驗收通過，收入已入帳。`, "/me");
    revalidatePath(`/requests/${r.id}`);
    return `/requests/${r.id}`;
  });
}
