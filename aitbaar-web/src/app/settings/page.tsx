import { headers } from "next/headers";
import { requireAccount } from "@/lib/auth/authorization";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { PageHeader } from "@/components/ui";
import { ProfileCard } from "@/features/auth/profile-card";
import { EmailCard } from "@/features/auth/email-card";
import { PasswordCard } from "@/features/auth/password-card";
import { TwoFactorCard } from "@/features/auth/two-factor-card";
import { PhotoCard } from "@/features/auth/photo-card";
import { SessionsCard } from "@/features/auth/sessions-card";
import { DeleteAccountCard } from "@/features/auth/delete-account-card";

export const metadata = { title: "Account settings" };

export default async function SettingsPage() {
  const user = await requireAccount();
  
  // Fetch all active sessions for this user
  const sessions = await db.session.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    select: { id: true, userAgent: true, createdAt: true },
  });

  // Determine current session
  const currentSession = await auth.api.getSession({ headers: await headers() });
  const sessionsWithCurrent = sessions.map((s) => ({
    ...s,
    current: currentSession?.session?.id === s.id,
  }));

  // Check if user has a password (rough heuristic: if 2FA is on, they must have a password)
  const hasPassword = Boolean(user.twoFactorEnabled);

  return (
    <>
      <PageHeader title="Account settings" description="Manage your profile, password, and security." />
      <div className="max-w-2xl space-y-5">
        <ProfileCard name={user.name} />
        <PhotoCard name={user.name} image={user.image} />
        <EmailCard email={user.email} signupEmail={user.signupEmail} />
        <PasswordCard hasPassword={hasPassword} />
        <TwoFactorCard enabled={Boolean(user.twoFactorEnabled)} required={false} />
        <SessionsCard sessions={sessionsWithCurrent} />
        <DeleteAccountCard />
      </div>
    </>
  );
}
