import { AppError } from "./rules";

export type ActionState = { error?: string; login?: boolean } | null;

export const LOGIN_REQUIRED: ActionState = { login: true, error: "請先登入，剛剛填的內容會留著" };

/** Turn a thrown error into something safe to show; never leak internals. */
export function toState(e: unknown): ActionState {
  if (e instanceof AppError) return { error: e.message };
  // redirect() works by throwing; let Next.js handle it.
  if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_")) {
    throw e;
  }
  console.error("[action]", e);
  return { error: "系統忙碌，請稍後再試" };
}
