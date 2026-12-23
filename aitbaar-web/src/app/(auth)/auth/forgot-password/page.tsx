import Link from "next/link";
import { ForgotPasswordForm } from "@/features/auth/forms";

export const metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Reset your password</h1>
      <p className="mb-5 text-sm text-muted">Enter your email and we will send you a reset link.</p>
      <ForgotPasswordForm />
      <Link href="/auth/login" className="mt-4 block text-center text-sm font-medium text-brand underline">
        Back to sign in
      </Link>
    </>
  );
}
