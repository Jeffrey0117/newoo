import { cookies } from "next/headers";
import { createLetMeUseVerifier } from "jwks-verify-kit";
import { getDb } from "./db";
import { upsertUser } from "./users";

export const TOKEN_COOKIE = "newoo_token";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  isAdmin: boolean;
}

type Verifier = ReturnType<typeof createLetMeUseVerifier>;
const g = globalThis as { __newooVerifier?: Verifier | null };

// LetMeUse signs every app's tokens with one ES256 key, so the `app` claim is
// the only tenant boundary — the kit enforces it and fails closed without it.
function verifier(): Verifier | null {
  if (g.__newooVerifier !== undefined) return g.__newooVerifier;
  const appId = process.env.NEXT_PUBLIC_LETMEUSE_APP_ID;
  const baseUrl = process.env.NEXT_PUBLIC_LETMEUSE_BASE_URL;
  if (!appId || !baseUrl) {
    console.error("[auth] LetMeUse is not configured; everyone is logged out");
    g.__newooVerifier = null;
    return null;
  }
  g.__newooVerifier = createLetMeUseVerifier({
    appId,
    baseUrl,
    onError: (e: Error) => console.warn("[jwks]", e.message),
  });
  return g.__newooVerifier;
}

function adminEmails(): string[] {
  return (process.env.NEWOO_ADMIN_EMAILS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export async function userFromToken(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  const v = verifier();
  if (!v) return null;
  const claims = await v.verifyAsync(token);
  if (!claims) return null;
  const email = typeof claims.email === "string" ? claims.email.toLowerCase() : "";
  if (!email) return null;
  const id = String(claims.sub);
  const name = String(claims.name || email.split("@")[0]);
  upsertUser(getDb(), { id, email, name });
  return { id, email, name, isAdmin: adminEmails().includes(email) };
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  return userFromToken(store.get(TOKEN_COOKIE)?.value);
}
