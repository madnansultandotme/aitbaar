
import { requirePageMember } from "@/lib/auth/authorization";
import { AppShell } from "@/features/dashboard/app-shell";
import { getMemberDashboardAvailability } from "@/server/services/dashboard.service";

/** Participant dashboard for members; the area switch is limited to real activity. */
export default async function AttendingLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageMember();
  // If the email isn't verified yet, let /me and /me/certificates show a notice; don't block the whole area.
  const availability = await getMemberDashboardAvailability(user);
  return (
    <AppShell user={user} area="attending" availability={availability}>
      {children}
    </AppShell>
  );
}
