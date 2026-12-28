import { redirect } from "next/navigation";
import { Card } from "@/components/ui";
import { PublicShell } from "@/components/public-shell";
import { OnboardingForm } from "@/features/onboarding/onboarding-form";
import { requirePageUser } from "@/lib/auth/authorization";
import { dashboardPathFor } from "@/lib/auth/paths";

export const metadata = { title: "Set up your account" };

export default async function OnboardingPage() {
  const user = await requirePageUser();
  if (user.role !== "HOST") redirect(dashboardPathFor(user.role));
  if (user.onboardingIntent) redirect("/dashboard");

  return (
    <PublicShell width="max-w-2xl" header="minimal" footer="minimal">
      <Card className="p-5 sm:p-8">
        <p className="text-sm font-semibold text-brand">One quick step</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">Welcome to Aitbaar, {user.name.split(" ")[0]}</h1>
        <p className="mt-2 mb-6 text-sm leading-relaxed text-muted">
          Tell us what brought you here. We’ll tailor your dashboard, and only show Attending or Hosting when you have matching event activity.
        </p>
        <OnboardingForm />
      </Card>
    </PublicShell>
  );
}
