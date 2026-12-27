import { requirePageOrganizer } from "@/lib/auth/authorization";
import { organizerPath } from "@/lib/qr";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";
import { AppShell } from "@/features/dashboard/app-shell";

export default async function OrganizerLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageOrganizer();
  const profile = await ensureOrganizerProfile(user);
  return (
    <AppShell user={user} area="hosting" extraLinks={[{ href: organizerPath(profile.slug), label: "My public page" }]}>
      {children}
    </AppShell>
  );
}
