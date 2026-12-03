import { getCurrentUser } from "@/lib/auth";
import HeaderShell from "./header-shell";

export default async function SiteHeader() {
  const user = await getCurrentUser();
  return <HeaderShell user={user ? { name: user.name, isAdmin: user.isAdmin } : null} />;
}
