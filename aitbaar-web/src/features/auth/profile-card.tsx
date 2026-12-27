"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { User } from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";
import { Button, Card, Field, Input, Notice } from "@/components/ui";

export function ProfileCard({ name }: { name: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const newName = String(new FormData(e.currentTarget).get("name") ?? "").trim();
    if (!newName) return setError("Enter your full name.");
    if (newName === name) {
      setEditing(false);
      return;
    }
    setPending(true);
    const { error } = await authClient.updateUser({ name: newName });
    setPending(false);
    if (error) return setError("Could not update your name. Try again.");
    setMessage("Your name has been updated.");
    setEditing(false);
    router.refresh();
  }

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center gap-2">
        <User className="size-5 text-brand" aria-hidden />
        <h2 className="text-base font-semibold">Profile</h2>
      </div>
      {error && <Notice tone="bad">{error}</Notice>}
      {message && <Notice tone="ok">{message}</Notice>}
      {editing ? (
        <form onSubmit={onSubmit} className="mt-4 space-y-3" noValidate>
          <Field label="Full name" htmlFor="profile-name">
            <Input id="profile-name" name="name" defaultValue={name} autoComplete="name" required />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save"}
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
            <p className="text-sm text-muted">Name</p>
            <p className="font-medium">{name}</p>
          </div>
          <Button variant="secondary" onClick={() => setEditing(true)}>
            Edit name
          </Button>
        </div>
      )}
    </Card>
  );
}
