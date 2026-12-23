import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/authorization";
import { dashboardPathFor } from "@/lib/auth/paths";

export const metadata = { title: "Dashboard" };

/** Sends each signed-in role to its own dashboard (/organizer or /admin). */
export default async function DashboardRedirect() {
  const user = await getCurrentUser();
  redirect(user ? dashboardPathFor(user.role) : "/auth/login");
}
