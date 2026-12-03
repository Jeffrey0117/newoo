import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { recordClick } from "@/lib/affiliates";
import { REF_COOKIE, REF_COOKIE_DAYS } from "@/lib/rules";

export const dynamic = "force-dynamic";

/**
 * A referral link. A real code counts one click and is remembered for
 * REF_COOKIE_DAYS (the last link clicked wins); anything else just goes to the page.
 * Relative Location: behind the proxy request.url is the internal address.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const res = new NextResponse(null, { status: 307, headers: { Location: "/material" } });
  const affiliate = recordClick(getDb(), code);
  if (affiliate) {
    res.cookies.set(REF_COOKIE, affiliate.code, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: REF_COOKIE_DAYS * 24 * 60 * 60,
    });
  }
  return res;
}
