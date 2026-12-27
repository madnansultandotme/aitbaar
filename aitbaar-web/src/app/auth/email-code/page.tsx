import { PageHeader } from "@/components/ui";
import { EmailCodeSignInForm } from "@/features/auth/forms";

export const metadata = { title: "Sign in with email code" };

export default function EmailCodeSignInPage() {
  return (
    <>
      <PageHeader title="Sign in with email code" description="We'll send you a sign-in link by email." />
      <EmailCodeSignInForm />
    </>
  );
}
