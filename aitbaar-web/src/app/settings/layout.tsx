import { requirePageMember } from "@/lib/auth/authorization";
import { AppShell } from "@/features/dashboard/app-shell";

/** Settings page: accessible from both Attending and Hosting areas, but uses Attending layout. */
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageMember();
  return (
    <AppShell user={user} area="attending">
      {children}
    </AppShell>
  );
}
