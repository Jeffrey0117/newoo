"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { checkoutPurchase } from "@/lib/settle";
import { createPurchase } from "@/lib/products";
import { setPayoutInfo } from "@/lib/users";
import { LOGIN_REQUIRED, toState, type ActionState } from "@/lib/action-state";

export async function buy(_: ActionState, f: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return LOGIN_REQUIRED;
  let target: string;
  try {
    const db = getDb();
    const pur = createPurchase(db, String(f.get("id") ?? ""), user.id);
    target = await checkoutPurchase(db, pur, user.email);
  } catch (e) {
    return toState(e);
  }
  redirect(target);
}

export async function savePayout(_: ActionState, f: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return LOGIN_REQUIRED;
  setPayoutInfo(getDb(), user.id, String(f.get("payout") ?? ""));
  redirect("/me?saved=1");
}
