import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/authorization";
import { registrationOpen } from "@/lib/auth/registration";
import { dashboardPathFor } from "@/lib/auth/paths";
import { RegisterForm } from "@/features/auth/forms";
import { Notice } from "@/components/ui";

export const metadata = { title: "Create your account" };

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect(dashboardPathFor(user.role));
  // Enforced on the server too (see lib/auth/auth.ts).
  const open = registrationOpen();
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Create your Aitbaar account</h1>
      {open ? (
        <>
          <p className="mb-5 text-sm text-muted">
            Join events, earn verifiable certificates, or organize events of your own. We’ll tailor your dashboard after signup.
          </p>
          <RegisterForm />
          <p className="mt-5 text-center text-sm text-muted">
            Already have an account?{" "}
            <Link href="/auth/login" className="font-medium text-brand underline">
              Sign in
            </Link>
          </p>
        </>
      ) : (
        <div className="mt-4 space-y-4">
          <Notice>New accounts are currently closed. Contact the platform administrator.</Notice>
          <Link href="/auth/login" className="block text-center text-sm font-medium text-brand underline">
            Back to sign in
          </Link>
        </div>
      )}
    </>
  );
}
