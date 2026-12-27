"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Mail } from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";
import { Button, Card, Field, Input, Notice } from "@/components/ui";

export function EmailCard({ email }: { email: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const newEmail = String(new FormData(e.currentTarget).get("email") ?? "").trim().toLowerCase();
    if (!newEmail) return setError("Enter your new email address.");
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
        <h2 className="text-base font-semibold">Email address</h2>
      </div>
      {error && <Notice tone="bad">{error}</Notice>}
      {message && <Notice tone="ok">{message}</Notice>}
      {editing ? (
        <form onSubmit={onSubmit} className="mt-4 space-y-3" noValidate>
          <Field label="New email address" htmlFor="email">
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </Field>
          <p className="text-sm text-muted">
            You'll receive a verification link at the new address. Click it to complete the change.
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
        <div className="mt-4 space-y-3">
          <div>
            <p className="text-sm text-muted">Current email</p>
            <p className="font-medium">{email}</p>
          </div>
          <Button variant="secondary" onClick={() => setEditing(true)}>
            Change email
          </Button>
        </div>
      )}
    </Card>
  );
}
