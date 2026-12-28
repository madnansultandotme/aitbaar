"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth/auth-client";
import { Button, Field, Input, Notice } from "@/components/ui";
import { PasswordInput } from "@/components/password-input";
import { GoogleSignInButton } from "./google-button";

/**
 * Only same-site dashboard paths are accepted as a return address. Anything else (other sites,
 * protocol-relative URLs) falls back to /dashboard, which sends each role to its own area.
 */
function safeNext(value: string | null): string {
  const ok = value && /^\/(admin|organizer|me|settings|account\/restore)(\/|$)/.test(value) && !value.startsWith("//") && !value.includes("\\");
  return ok ? value : "/dashboard";
}

/** Messages that never say whether an account exists, except after the password was right. */
function signInErrorMessage(error: { status?: number; code?: string; message?: string }): string {
  if (error.status === 429) return "Too many sign-in attempts. Wait a few minutes, or reset your password.";
  if (error.code === "EMAIL_NOT_VERIFIED") return "Confirm your email first. We have sent you a new verification link.";
  if (error.status === 403 && error.message) return error.message; // suspended account (only after a correct password)
  return "Incorrect email or password.";
}

/** Second sign-in step for accounts with two-factor authentication. */
function TwoFactorStep({ next }: { next: string }) {
  const router = useRouter();
  const [backup, setBackup] = useState(false);
  const { error, setError, pending, setPending } = useAuthForm();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const code = String(new FormData(e.currentTarget).get("code") ?? "").replace(/\s+/g, "");
    if (!code) return setError(backup ? "Enter one of your backup codes." : "Enter the 6-digit code from your authenticator app.");
    setPending(true);
    const { error } = backup
      ? await authClient.twoFactor.verifyBackupCode({ code })
      : await authClient.twoFactor.verifyTotp({ code });
    setPending(false);
    if (error) return setError(error.status === 429 ? "Too many attempts. Wait a minute and try again." : "That code is not valid. Try again.");
    router.replace(next);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Notice tone="bad">{error}</Notice>}
      <p className="text-sm text-muted">
        {backup ? "Enter one of the backup codes you saved when you turned on two-factor authentication." : "Open your authenticator app and enter the 6-digit code for Aitbaar."}
      </p>
      <Field label={backup ? "Backup code" : "Authentication code"} htmlFor="code">
        <Input
          key={backup ? "backup" : "totp"}
          id="code"
          name="code"
          autoComplete="one-time-code"
          inputMode={backup ? "text" : "numeric"}
          autoCapitalize="none"
          required
          className="min-h-12 text-center text-lg tracking-[0.3em]"
        />
      </Field>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Checking…" : "Verify and sign in"}
      </Button>
      <Button type="button" variant="ghost" className="w-full" onClick={() => setBackup((b) => !b)}>
        {backup ? "Use my authenticator app instead" : "Use a backup code"}
      </Button>
    </form>
  );
}

function useAuthForm() {
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return { error, setError, message, setMessage, pending, setPending };
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const resetDone = params.get("reset") === "1";
  const { error, setError, pending, setPending } = useAuthForm();
  const [twoFactor, setTwoFactor] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "").trim().toLowerCase();
    const password = String(fd.get("password") ?? "");
    // The form is noValidate, so say what is missing instead of sending an empty request.
    if (!email || !password) return setError("Enter your email and password.");
    setPending(true);
    const { data, error } = await authClient.signIn.email({ email, password, callbackURL: "/dashboard" });
    setPending(false);
    if (error) {
      setError(signInErrorMessage(error));
      return;
    }
    if (data && "twoFactorRedirect" in data && data.twoFactorRedirect) {
      setTwoFactor(true);
      return;
    }
    router.replace(next);
    router.refresh();
  }

  if (twoFactor) return <TwoFactorStep next={next} />;

  return (
    <>
      <GoogleSignInButton mode="signin" />
      <div className="relative my-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-line" />
        </div>
        <div className="relative flex justify-center text-sm">
          <span className="bg-white px-4 text-muted">Or continue with email</span>
        </div>
      </div>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Notice tone="bad">{error}</Notice>}
      {!error && resetDone && <Notice tone="ok">Your password has been changed. Sign in with your new password.</Notice>}
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Password" htmlFor="password">
        <PasswordInput id="password" name="password" autoComplete="current-password" required />
      </Field>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
      <div className="space-y-2 text-center text-sm text-muted">
        <p>
          <Link href="/auth/forgot-password" className="font-medium text-brand underline">
            Forgot your password?
          </Link>
        </p>
        <p>
          <Link href="/auth/email-code" className="font-medium text-brand underline">
            Sign in with email code instead
          </Link>
        </p>
        <p>
          New to Aitbaar?{" "}
          <Link href="/auth/register" className="font-medium text-brand underline">
            Create an account
          </Link>
        </p>
      </div>
    </form>
    </>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const { error, setError, message, setMessage, pending, setPending } = useAuthForm();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") ?? "").trim();
    const email = String(fd.get("email") ?? "").trim().toLowerCase();
    const password = String(fd.get("password") ?? "");
    if (!name) return setError("Enter your full name.");
    if (!email) return setError("Enter your email address.");
    if (password.length < 10) return setError("Use a password of at least 10 characters.");
    setPending(true);
    const { data, error } = await authClient.signUp.email({ name, email, password, callbackURL: "/dashboard" });
    setPending(false);
    if (error) {
      // Generic on purpose: the message must not confirm that an account already exists for this email.
      return setError(
        error.status === 429
          ? "Too many attempts. Wait a minute and try again."
          : error.status === 403 && error.message
            ? error.message
            : "We could not create an account with these details. If you already have one, sign in or reset your password.",
      );
    }
    // With email verification on there is no session yet: the account starts after the link is used.
    if (!data?.token) {
      setMessage("Check your email. We sent a link to confirm your address and finish creating your account.");
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  if (message) return <Notice tone="ok">{message}</Notice>;

  return (
    <>
      <GoogleSignInButton mode="signup" />
      <div className="relative my-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-line" />
        </div>
        <div className="relative flex justify-center text-sm">
          <span className="bg-white px-4 text-muted">Or sign up with email</span>
        </div>
      </div>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Notice tone="bad">{error}</Notice>}
      <Field label="Full name" htmlFor="name">
        <Input id="name" name="name" autoComplete="name" required />
      </Field>
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Password" htmlFor="password" hint="At least 10 characters.">
        <PasswordInput id="password" name="password" autoComplete="new-password" minLength={10} required />
      </Field>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </Button>
      <p className="text-center text-xs text-muted">
        By creating an account, you agree to our{" "}
        <Link href="/terms" className="underline hover:text-ink">
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline hover:text-ink">
          Privacy Policy
        </Link>
        .
      </p>
    </form>
    </>
  );
}

export function ForgotPasswordForm() {
  const { error, setError, message, setMessage, pending, setPending } = useAuthForm();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "").trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return setError("Enter a valid email address.");
    }

    setPending(true);
    try {
      const { error: requestError } = await authClient.requestPasswordReset({
        email,
        redirectTo: "/auth/reset-password",
      });
      if (requestError) {
        setError("We couldn't send the reset link right now. Try again shortly.");
        return;
      }
      // Keep the same success response whether or not the account exists.
      setMessage("If an account exists for that email, a reset link has been sent.");
    } catch {
      setError("We couldn't send the reset link right now. Try again shortly.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Notice tone="bad">{error}</Notice>}
      {message && <Notice tone="ok">{message}</Notice>}
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const token = useSearchParams().get("token");
  const { error, setError, pending, setPending } = useAuthForm();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!token) return setError("This reset link is invalid or has expired.");
    const fd = new FormData(e.currentTarget);
    const password = String(fd.get("password") ?? "");
    if (password.length < 10) return setError("Use a password of at least 10 characters.");
    setPending(true);
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    setPending(false);
    if (error) return setError("This reset link is invalid or has expired.");
    // Tell the login page to confirm the change, otherwise the person is left wondering whether it worked.
    router.replace("/auth/login?reset=1");
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Notice tone="bad">{error}</Notice>}
      <Field label="New password" htmlFor="password" hint="At least 10 characters.">
        <PasswordInput id="password" name="password" autoComplete="new-password" minLength={10} required />
      </Field>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Saving…" : "Set new password"}
      </Button>
    </form>
  );
}

export function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <Button
      variant="ghost"
      className={className ?? "w-full justify-start"}
      disabled={pending}
      onClick={async () => {
        setPending(true);
        await authClient.signOut();
        router.replace("/auth/login");
        router.refresh();
      }}
    >
      {pending ? "Signing out…" : "Sign out"}
    </Button>
  );
}

type EmailCodeStep = "request" | "verify";

/** Email code (magic link) sign-in for members. Admin cannot use this (would skip required 2FA). */
export function EmailCodeSignInForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const { error, setError, message, setMessage, pending, setPending } = useAuthForm();
  const [step, setStep] = useState<EmailCodeStep>("request");
  const [email, setEmail] = useState("");

  async function requestCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const fd = new FormData(e.currentTarget);
    const emailInput = String(fd.get("email") ?? "").trim().toLowerCase();
    if (!emailInput) return setError("Enter your email address.");
    setPending(true);
    const { error } = await authClient.signIn.magicLink({ email: emailInput, callbackURL: next });
    setPending(false);
    if (error) {
      return setError(
        error.status === 429
          ? "Too many attempts. Wait a minute and try again."
          : error.status === 403 && error.message
            ? error.message
            : "Could not send code. Try again or sign in with your password.",
      );
    }
    setEmail(emailInput);
    setStep("verify");
    setMessage("Check your email for a sign-in link. It expires in 5 minutes.");
  }

  if (step === "verify") {
    return (
      <div className="space-y-4">
        {error && <Notice tone="bad">{error}</Notice>}
        {message && <Notice tone="ok">{message}</Notice>}
        <p className="text-sm text-muted">
          We sent a sign-in link to <strong>{email}</strong>. Click it to continue.
        </p>
        <div className="space-y-2 text-center text-sm text-muted">
          <p>
            <button
              type="button"
              onClick={() => {
                setStep("request");
                setError(null);
                setMessage(null);
              }}
              className="font-medium text-brand underline"
            >
              Use a different email
            </button>
          </p>
          <p>
            <Link href="/auth/login" className="font-medium text-brand underline">
              Sign in with password instead
            </Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={requestCode} className="space-y-4" noValidate>
      {error && <Notice tone="bad">{error}</Notice>}
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Sending…" : "Send sign-in link"}
      </Button>
      <div className="space-y-2 text-center text-sm text-muted">
        <p>
          <Link href="/auth/login" className="font-medium text-brand underline">
            Sign in with password instead
          </Link>
        </p>
        <p>
          New member?{" "}
          <Link href="/auth/register" className="font-medium text-brand underline">
            Create an account
          </Link>
        </p>
      </div>
    </form>
  );
}
