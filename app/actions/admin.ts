"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { completeRequest, markRefunded, releaseClaim } from "@/lib/requests";
import { setHidden } from "@/lib/products";
import { markUserPaid } from "@/lib/earnings";
import { toState, type ActionState } from "@/lib/action-state";
import { AppError } from "@/lib/rules";

async function asAdmin(fn: (adminId: string) => void): Promise<ActionState> {
  const user = await getCurrentUser();
  try {
    if (!user?.isAdmin) throw new AppError("沒有權限");
    fn(user.id);
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/admin");
  return null;
}

const id = (f: FormData) => String(f.get("id") ?? "");

export async function adminRelease(_: ActionState, f: FormData) {
  return asAdmin((a) => releaseClaim(getDb(), id(f), a, true));
}

export async function adminComplete(_: ActionState, f: FormData) {
  return asAdmin((a) => completeRequest(getDb(), id(f), a, true));
}

export async function adminRefund(_: ActionState, f: FormData) {
  return asAdmin(() => markRefunded(getDb(), id(f)));
}

export async function adminPayout(_: ActionState, f: FormData) {
  return asAdmin(() => markUserPaid(getDb(), id(f)));
}

export async function adminToggleProduct(_: ActionState, f: FormData) {
  return asAdmin(() => setHidden(getDb(), id(f), f.get("hide") === "1"));
}
