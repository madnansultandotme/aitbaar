import { requirePageOrganizer } from "@/lib/auth/authorization";
import { db } from "@/lib/db/client";
import { organizerPath } from "@/lib/qr";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";
import { getMemberDashboardAvailability } from "@/server/services/dashboard.service";
import { AppShell } from "@/features/dashboard/app-shell";

export default async function OrganizerLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageOrganizer();
  const [profile, availability, organizerEvents] = await Promise.all([
    ensureOrganizerProfile(user),
    getMemberDashboardAvailability(user),
    db.event.findMany({
      where: user.role === "ADMIN" ? {} : { createdById: user.id },
      orderBy: { updatedAt: "desc" },
      take: 25,
      select: { id: true, name: true, status: true },
    }),
  ]);
  return (
    <AppShell
      user={user}
      area="hosting"
      availability={availability}
      organizerEvents={organizerEvents}
      extraLinks={[{ href: organizerPath(profile.slug), label: "My public page" }]}
    >
      {children}
    </AppShell>
  );
}
