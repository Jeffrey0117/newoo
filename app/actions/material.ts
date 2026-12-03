"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { applyAffiliate } from "@/lib/affiliates";
import { createMaterialOrder, refundOrder, saveMaterial } from "@/lib/material";
import { checkoutMaterial } from "@/lib/settle";
import { LOGIN_REQUIRED, toState, type ActionState } from "@/lib/action-state";
import { AppError, REF_COOKIE } from "@/lib/rules";

/**
 * Buy the material. The form carries no price, commission or code: the price is
 * a server constant and the referrer comes from the httpOnly cookie set by /r/<code>.
 */
export async function buyMaterial(_: ActionState, _f: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return LOGIN_REQUIRED;
  let target: string;
  try {
    const db = getDb();
    const ref = (await cookies()).get(REF_COOKIE)?.value ?? null;
    const order = createMaterialOrder(db, user.id, ref);
    target = await checkoutMaterial(db, order, user.email);
  } catch (e) {
    return toState(e);
  }
  redirect(target);
}

export async function joinAffiliate(_: ActionState, f: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return LOGIN_REQUIRED;
  try {
    if (f.get("agree") !== "on") throw new AppError("請先勾選同意推廣規則");
    applyAffiliate(getDb(), user.id);
  } catch (e) {
    return toState(e);
  }
  redirect("/affiliate");
}

async function asAdmin(fn: () => void): Promise<ActionState> {
  const user = await getCurrentUser();
  try {
    if (!user?.isAdmin) throw new AppError("沒有權限");
    fn();
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/admin");
  revalidatePath("/material");
  return null;
}

export async function adminSaveMaterial(_: ActionState, f: FormData): Promise<ActionState> {
  return asAdmin(() => {
    saveMaterial(getDb(), {
      title: String(f.get("title") ?? ""),
      summary: String(f.get("summary") ?? ""),
      content: String(f.get("content") ?? ""),
      published: f.get("published") === "on",
    });
  });
}

/** Refund already done in the NewebPay back office; this takes back access and commission. */
export async function adminRefundMaterial(_: ActionState, f: FormData): Promise<ActionState> {
  return asAdmin(() => {
    refundOrder(getDb(), String(f.get("id") ?? ""));
  });
}
