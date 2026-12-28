"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Key } from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";
import { Button, Card, Field, Notice } from "@/components/ui";
import { PasswordInput } from "@/components/password-input";

export function PasswordCard({ hasPassword }: { hasPassword: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const fd = new FormData(e.currentTarget);
    const currentPassword = hasPassword ? String(fd.get("currentPassword") ?? "") : undefined;
    const newPassword = String(fd.get("newPassword") ?? "");
    const confirmPassword = String(fd.get("confirmPassword") ?? "");

    if (hasPassword && !currentPassword) return setError("Enter your current password.");
    if (newPassword.length < 10) return setError("Use a password of at least 10 characters.");
    if (newPassword !== confirmPassword) return setError("The passwords do not match.");

    setPending(true);
    try {
      const { error } = await authClient.changePassword({
        currentPassword: currentPassword || "",
        newPassword,
        revokeOtherSessions: false,
      });
      if (error) {
        setError(
          hasPassword && error.status === 401
            ? "Your current password is not correct."
            : hasPassword
              ? "Could not change your password. Try again."
              : "Could not set your password. Try again.",
        );
        return;
      }
      setMessage(hasPassword ? "Your password has been changed." : "Your password has been set.");
      setEditing(false);
      router.refresh();
    } catch {
      setError(hasPassword ? "Could not change your password. Try again." : "Could not set your password. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center gap-2">
        <Key className="size-5 text-brand" aria-hidden />
        <h2 className="text-base font-semibold">Password</h2>
      </div>
      {error && <Notice tone="bad">{error}</Notice>}
      {message && <Notice tone="ok">{message}</Notice>}
      {editing ? (
        <form onSubmit={onSubmit} className="mt-4 space-y-3" noValidate>
          {hasPassword && (
            <Field label="Current password" htmlFor="current-password">
              <PasswordInput id="current-password" name="currentPassword" autoComplete="current-password" required />
            </Field>
          )}
          <Field label="New password" htmlFor="new-password" hint="At least 10 characters.">
            <PasswordInput id="new-password" name="newPassword" autoComplete="new-password" minLength={10} required />
          </Field>
          <Field label="Confirm new password" htmlFor="confirm-password">
            <PasswordInput id="confirm-password" name="confirmPassword" autoComplete="new-password" minLength={10} required />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : hasPassword ? "Change password" : "Set password"}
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
        <div className="mt-4 space-y-3">
          <p className="text-sm text-muted">
            {hasPassword
              ? "Change your password to sign in. Your other sessions will stay signed in."
              : "Set a password so you can sign in with it. You can also sign in with an email code."}
          </p>
          <Button variant="secondary" onClick={() => setEditing(true)}>
            {hasPassword ? "Change password" : "Set password"}
          </Button>
        </div>
      )}
    </Card>
  );
}
