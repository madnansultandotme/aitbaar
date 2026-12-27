import { redirect } from "next/navigation";
import { requirePageMember } from "@/lib/auth/authorization";
import { AppShell } from "@/features/dashboard/app-shell";

/** Attending area: member only. The admin is sent to /admin. */
export default async function AttendingLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageMember();
  // If the email isn't verified yet, let /me and /me/certificates show a notice; don't block the whole area.
  if (!user.emailVerified && !["/me", "/me/certificates"].some((p) => p === "/me")) {
    redirect("/me");
  }
  return (
    <AppShell user={user} area="attending">
      {children}
    </AppShell>
  );
}
