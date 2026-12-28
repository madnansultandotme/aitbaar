import { requirePageMember } from "@/lib/auth/authorization";
import { AppShell } from "@/features/dashboard/app-shell";
import { getMemberDashboardAvailability } from "@/server/services/dashboard.service";

/** Settings page: uses the shared workspace switch when the member has event activity. */
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageMember();
  const availability = await getMemberDashboardAvailability(user);
  return (
    <AppShell user={user} area="attending" availability={availability}>
      {children}
    </AppShell>
  );
}
