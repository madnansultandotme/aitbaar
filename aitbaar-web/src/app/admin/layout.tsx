import { requirePageAdminSession } from "@/lib/auth/authorization";
import { AppShell } from "@/features/dashboard/app-shell";

/** The frame only checks the role; every page also requires two-factor (requirePageAdmin), except its setup page. */
export default async function PlatformAdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageAdminSession();
  return <AppShell user={user} area="admin">{children}</AppShell>;
}
