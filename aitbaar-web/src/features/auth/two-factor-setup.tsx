"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import QRCode from "qrcode";
import { ShieldCheck } from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";
import { Badge, Button, Card, Field, Input, Notice } from "@/components/ui";
import { PasswordInput } from "@/components/password-input";

type Step = { kind: "idle" } | { kind: "scan"; qr: string; uri: string; backupCodes: string[] };

/**
 * Turn on TOTP two-factor authentication: confirm the password, scan the QR in an authenticator app,
 * save the backup codes, then enter a code to finish. `required` hides the option to turn it off.
 */
export function TwoFactorSetup({ enabled, required }: { enabled: boolean; required: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function start(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const password = String(new FormData(e.currentTarget).get("password") ?? "");
    if (!password) return setError("Enter your password.");
    setPending(true);
    const { data, error } = await authClient.twoFactor.enable({ password });
    if (error || !data || !("totpURI" in data) || !data.totpURI) {
      setPending(false);
      return setError(error?.status === 429 ? "Too many attempts. Wait a minute." : "Your password is not correct.");
    }
    const qr = await QRCode.toDataURL(data.totpURI, { margin: 1, width: 220 });
    setPending(false);
    setStep({ kind: "scan", qr, uri: data.totpURI, backupCodes: data.backupCodes ?? [] });
  }

  async function confirm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const code = String(new FormData(e.currentTarget).get("code") ?? "").replace(/\s+/g, "");
    if (!/^\d{6}$/.test(code)) return setError("Enter the 6-digit code from your authenticator app.");
    setPending(true);
    const { error } = await authClient.twoFactor.verifyTotp({ code });
    setPending(false);
    if (error) return setError("That code is not valid. Check the time on your phone and try again.");
    setStep({ kind: "idle" });
    setMessage("Two-factor authentication is on.");
    router.refresh();
  }

  async function disable(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const password = String(new FormData(e.currentTarget).get("password") ?? "");
    if (!password) return setError("Enter your password.");
    setPending(true);
    const { error } = await authClient.twoFactor.disable({ password });
    setPending(false);
    if (error) return setError("Your password is not correct.");
    setMessage("Two-factor authentication is off.");
    router.refresh();
  }

  return (
    <Card className="max-w-xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <ShieldCheck className="size-5 text-brand" aria-hidden /> Two-factor authentication
        </h2>
        <Badge tone={enabled ? "ok" : "warn"}>{enabled ? "On" : "Off"}</Badge>
      </div>
      <div className="space-y-4">
        {error && <Notice tone="bad">{error}</Notice>}
        {message && <Notice tone="ok">{message}</Notice>}

        {step.kind === "scan" ? (
          <form onSubmit={confirm} className="space-y-4" noValidate>
            <p className="text-sm">1. Scan this code with an authenticator app (Google Authenticator, 1Password, Authy, …).</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={step.qr} alt="QR code for your authenticator app" width={220} height={220} className="rounded border border-line" />
            <details className="text-sm">
              <summary className="cursor-pointer text-muted">Can’t scan? Enter the setup key manually</summary>
              <code className="mt-2 block break-all rounded bg-surface p-2 text-xs">{new URL(step.uri).searchParams.get("secret")}</code>
            </details>
            <div>
              <p className="text-sm">2. Save these backup codes somewhere safe. Each one signs you in once if you lose your phone.</p>
              <ul className="mt-2 grid grid-cols-2 gap-1 rounded bg-surface p-3 font-mono text-sm">
                {step.backupCodes.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
            <Field label="3. Enter the 6-digit code from the app" htmlFor="totp-code">
              <Input id="totp-code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required className="max-w-40 text-center tracking-[0.3em]" />
            </Field>
            <Button type="submit" disabled={pending}>{pending ? "Checking…" : "Turn on two-factor"}</Button>
          </form>
        ) : enabled ? (
          required ? (
            <p className="text-sm text-muted">Two-factor authentication is required for the platform admin and cannot be turned off.</p>
          ) : (
            <form onSubmit={disable} className="space-y-3" noValidate>
              <p className="text-sm text-muted">You will be asked for a code from your authenticator app each time you sign in.</p>
              <Field label="Password (to turn it off)" htmlFor="tf-off-password">
                <PasswordInput id="tf-off-password" name="password" autoComplete="current-password" required />
              </Field>
              <Button type="submit" variant="secondary" disabled={pending}>{pending ? "Working…" : "Turn off two-factor"}</Button>
            </form>
          )
        ) : (
          <form onSubmit={start} className="space-y-3" noValidate>
            <p className="text-sm text-muted">
              {required
                ? "The platform admin can change every organizer's data, so this account needs a code from an authenticator app at each sign-in. Set it up to continue."
                : "Add a code from an authenticator app to each sign-in, so a stolen password is not enough to get into your account."}
            </p>
            <Field label="Password" htmlFor="tf-password">
              <PasswordInput id="tf-password" name="password" autoComplete="current-password" required />
            </Field>
            <Button type="submit" disabled={pending}>{pending ? "Working…" : "Set up two-factor"}</Button>
          </form>
        )}
      </div>
    </Card>
  );
}
