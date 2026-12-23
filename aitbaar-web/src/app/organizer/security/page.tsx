import { requirePageOrganizer } from "@/lib/auth/authorization";
import { PageHeader } from "@/components/ui";
import { TwoFactorSetup } from "@/features/auth/two-factor-setup";

export const metadata = { title: "Security" };

export default async function OrganizerSecurityPage() {
  const user = await requirePageOrganizer();
  return (
    <>
      <PageHeader title="Security" description="Protect your organizer account." />
      <TwoFactorSetup enabled={Boolean(user.twoFactorEnabled)} required={false} />
    </>
  );
}
