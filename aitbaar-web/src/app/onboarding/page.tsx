import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/authorization";
import { dashboardPathFor } from "@/lib/auth/paths";
import { OnboardingFlow } from "@/features/onboarding/onboarding-flow";

export const metadata = {
  title: "Welcome to Aitbaar",
  description: "Let's personalize your experience",
};

export default async function OnboardingPage() {
  const user = await getCurrentUser();
  
  // Redirect to dashboard if user has already completed onboarding
  if (user && user.onboardingIntent) {
    redirect(dashboardPathFor(user.role));
  }
  
  // Redirect to login if not authenticated
  if (!user) {
    redirect("/auth/login?from=/onboarding");
  }

  return <OnboardingFlow user={user} />;
}
