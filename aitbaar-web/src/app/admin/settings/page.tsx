import { requirePageAdminSession } from "@/lib/auth/authorization";
import { Notice, PageHeader } from "@/components/ui";
import { TwoFactorCard } from "@/features/auth/two-factor-card";

export const metadata = { title: "Security" };

/** Reachable without two-factor: every other admin page sends an admin here until it is on. */
export default async function AdminSettingsPage() {
  const user = await requirePageAdminSession();
  return (
    <>
      <PageHeader title="Security" description="Protect the platform admin account." />
      {!user.twoFactorEnabled && (
        <div className="mb-6 max-w-xl">
          <Notice tone="warn">Turn on two-factor authentication to use the rest of the admin area.</Notice>
        </div>
      )}
      <div className="max-w-2xl space-y-5">
        <TwoFactorCard enabled={Boolean(user.twoFactorEnabled)} required />
      </div>
    </>
  );
}
