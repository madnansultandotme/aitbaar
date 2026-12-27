import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/authorization";
import { restoreDeadline } from "@/lib/auth/account-state";
import { PageHeader, Notice, Card } from "@/components/ui";
import { SignOutButton } from "@/features/auth/forms";
import { RestoreAccountButton } from "@/features/auth/restore-account-button";

export const metadata = { title: "Restore account" };

export default async function RestoreAccountPage() {
  const user = await getCurrentUser();
  
  // Not signed in: go to login
  if (!user) redirect("/auth/login");
  
  // Account not deleted: go to dashboard
  if (!user.deletedAt) redirect("/dashboard");

  const deadline = restoreDeadline(user.deletedAt);
  const daysLeft = Math.ceil((deadline.getTime() - Date.now()) / (24 * 60 * 60 * 1000));

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <PageHeader
        title="Your account is scheduled for deletion"
        description="You can restore it now or sign out and lose access after the deadline."
      />
      
      <Card className="mt-6 p-6">
        <div className="space-y-4">
          <Notice tone="warn">
            Your account will be permanently deleted in <strong>{daysLeft} days</strong> (
            {deadline.toLocaleDateString()}). After that, your name and email will be removed and cannot be recovered.
          </Notice>

          <div className="text-sm text-muted">
            <p className="mb-2 font-semibold">What happens if you restore:</p>
            <ul className="ml-4 list-disc space-y-1">
              <li>Your account regains full access immediately.</li>
              <li>Your events, certificates, and profile are restored.</li>
              <li>You can sign in and manage your organizer account as before.</li>
            </ul>
          </div>

          <div className="text-sm text-muted">
            <p className="mb-2 font-semibold">What happens if you don't restore:</p>
            <ul className="ml-4 list-disc space-y-1">
              <li>After {daysLeft} days, your name and email are permanently removed.</li>
              <li>Your events and certificates remain visible, but show "Deleted account" as the organizer.</li>
              <li>This cannot be undone.</li>
            </ul>
          </div>

          <div className="flex gap-3 border-t border-line/80 pt-4">
            <RestoreAccountButton />
            <SignOutButton />
          </div>
        </div>
      </Card>
    </div>
  );
}
