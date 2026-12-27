"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AlertTriangle } from "lucide-react";
import { Button, Card, Field, Input, Notice } from "@/components/ui";

export function DeleteAccountCard() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const confirmation = String(new FormData(e.currentTarget).get("confirmation") ?? "").trim();
    if (confirmation !== "DELETE") return setError('Type "DELETE" to confirm.');
    
    setPending(true);
    try {
      const res = await fetch("/api/account/delete", { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setPending(false);
        return setError(data?.error || "Could not delete your account. Try again.");
      }
      // Redirect to restore page (account is now soft-deleted)
      router.replace("/account/restore");
      router.refresh();
    } catch {
      setError("Could not delete your account. Try again.");
      setPending(false);
    }
  }

  return (
    <Card className="border-red-200 bg-red-50/50 p-5">
      <div className="mb-4 flex items-center gap-2">
        <AlertTriangle className="size-5 text-red-600" aria-hidden />
        <h2 className="text-base font-semibold text-red-900">Delete account</h2>
      </div>
      {error && <Notice tone="bad">{error}</Notice>}
      {confirming ? (
        <form onSubmit={onSubmit} className="mt-4 space-y-3" noValidate>
          <div className="rounded-lg bg-white/80 p-3 text-sm text-red-900">
            <p className="mb-2 font-semibold">What happens when you delete your account:</p>
            <ul className="ml-4 list-disc space-y-1">
              <li>Your events and certificates will remain visible to attendees.</li>
              <li>Your profile will show "Deleted account" instead of your name.</li>
              <li>You have 90 days to restore your account and regain full access.</li>
              <li>After 90 days, your name and email are permanently removed and cannot be recovered.</li>
            </ul>
          </div>
          <Field label='Type "DELETE" to confirm' htmlFor="delete-confirmation">
            <Input
              id="delete-confirmation"
              name="confirmation"
              autoComplete="off"
              required
              className="font-mono uppercase"
            />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" variant="danger" disabled={pending}>
              {pending ? "Deleting…" : "Delete my account"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setConfirming(false);
                setError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-red-900">
            Permanently delete your account and all associated data. This cannot be undone after 90 days.
          </p>
          <Button variant="danger" onClick={() => setConfirming(true)}>
            Delete account
          </Button>
        </div>
      )}
    </Card>
  );
}
