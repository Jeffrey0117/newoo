import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getMaterial } from "@/lib/material";
import HeaderShell from "./header-shell";

export default async function SiteHeader() {
  const user = await getCurrentUser();
  const materialLive = getMaterial(getDb()).published === 1;
  return <HeaderShell user={user ? { name: user.name, isAdmin: user.isAdmin } : null} materialLive={materialLive} />;
}
