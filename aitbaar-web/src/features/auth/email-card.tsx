"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Mail, ShieldCheck } from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";
import { Button, Card, Field, Input, Notice } from "@/components/ui";

export function EmailCard({ email, signupEmail }: { email: string; signupEmail?: string | null }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // Use signupEmail if available, otherwise fall back to current email
  const primaryEmail = signupEmail || email;
  const canChangeEmail = email !== primaryEmail;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const newEmail = String(new FormData(e.currentTarget).get("email") ?? "").trim().toLowerCase();
    if (!newEmail) return setError("Enter your new email address.");
    
    // Prevent changing to the signup email
    if (newEmail === primaryEmail) {
      return setError("You cannot change your email to your signup email.");
    }
    
    if (newEmail === email) {
      setEditing(false);
      return;
    }
    setPending(true);
    const { error } = await authClient.changeEmail({ newEmail });
    setPending(false);
    if (error) {
      return setError(
        error.status === 400
          ? "That email address is already in use."
          : "Could not change your email. Try again.",
      );
    }
    setMessage("Check your new email address for a verification link to complete the change.");
    setEditing(false);
    router.refresh();
  }

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center gap-2">
        <Mail className="size-5 text-brand" aria-hidden />
        <h2 className="text-base font-semibold">Email addresses</h2>
      </div>
      {error && <Notice tone="bad">{error}</Notice>}
      {message && <Notice tone="ok">{message}</Notice>}
      
      <div className="mt-4 space-y-4">
        {/* Primary/Signup Email - Cannot be changed */}
        <div className="rounded-lg border border-line bg-surface p-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="mb-1 flex items-center gap-2">
                <p className="text-sm font-medium text-muted-foreground">Primary email (Signup)</p>
                <ShieldCheck className="size-4 text-green-600" aria-hidden />
              </div>
              <p className="font-medium break-all">{primaryEmail}</p>
            </div>
          </div>
          <p className="mt-2 text-xs text-muted">
            This is your signup email and cannot be changed. Used for account recovery.
          </p>
        </div>

        {/* Current Email - Can add additional or revert to primary */}
        {canChangeEmail && (
          <div className="rounded-lg border border-border p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <p className="mb-1 text-sm font-medium text-muted-foreground">Additional email</p>
                <p className="font-medium break-all">{email}</p>
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              You can change this to another email or revert to your primary email.
            </p>
          </div>
        )}

        {editing ? (
          <form onSubmit={onSubmit} className="mt-4 space-y-3" noValidate>
            <Field label="Additional email address" htmlFor="email">
              <Input id="email" name="email" type="email" autoComplete="email" required />
            </Field>
            <p className="text-sm text-muted">
              You&apos;ll receive a verification link at the new address. Click it to complete the change.
              Your primary email ({primaryEmail}) will remain unchanged.
            </p>
            <div className="flex gap-2">
              <Button type="submit" disabled={pending}>
                {pending ? "Sending…" : "Send verification link"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setEditing(false);
                  setError(null);
                  setMessage(null);
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setEditing(true)}>
              {canChangeEmail ? "Change additional email" : "Add additional email"}
            </Button>
            {canChangeEmail && (
              <Button
                variant="secondary"
                onClick={async () => {
                  setPending(true);
                  const { error } = await authClient.changeEmail({ newEmail: primaryEmail });
                  setPending(false);
                  if (error) {
                    setError("Could not revert to primary email. Try again.");
                  } else {
                    setMessage("Email reverted to your primary email.");
                    router.refresh();
                  }
                }}
                disabled={pending}
              >
                Revert to primary
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
