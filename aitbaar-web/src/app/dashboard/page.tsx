import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/authorization";


export const metadata = { title: "Dashboard" };

/** Routes new members through onboarding, then to the dashboard matching their chosen intent. */
export default async function DashboardRedirect() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");
  if (user.role === "ADMIN") redirect("/admin");
  if (!user.onboardingIntent) redirect("/onboarding");
  redirect(user.onboardingIntent === "ATTEND_EVENTS" ? "/me" : "/organizer");
}
