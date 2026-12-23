"use client";

import { useActionState } from "react";
import { Button, Field, Input } from "@/components/ui";
import { FormMessage } from "@/components/client";
import type { FormState } from "@/features/form-state";
import { reactivateOrganizerAction, suspendOrganizerAction } from "./actions";

export function SuspensionForm({ userId, suspended }: { userId: string; suspended: boolean }) {
  const [suspendState, suspend, suspending] = useActionState(suspendOrganizerAction.bind(null, userId), null);
  const [reactivateState, reactivate, reactivating] = useActionState(
    async (previous: FormState | null): Promise<FormState> => {
      void previous; // required by useActionState, not needed here
      return reactivateOrganizerAction(userId);
    },
    null,
  );

  if (suspended) {
    return (
      <form action={reactivate} className="space-y-3">
        <FormMessage state={reactivateState} />
        <p className="text-sm text-muted">Reactivating restores their sign-in, dashboard, public pages and check-in links exactly as they were.</p>
        <Button type="submit" disabled={reactivating}>{reactivating ? "Reactivating…" : "Reactivate organizer"}</Button>
      </form>
    );
  }
  return (
    <form
      action={suspend}
      onSubmit={(e) => {
        if (!window.confirm("Suspend this organizer? They will be signed out immediately and their public pages and check-in links will stop working.")) {
          e.preventDefault();
        }
      }}
      className="space-y-3"
    >
      <FormMessage state={suspendState} />
      <Field label="Reason (optional, kept in the audit log)" htmlFor="reason">
        <Input id="reason" name="reason" maxLength={500} />
      </Field>
      <p className="text-sm text-muted">
        Nothing is deleted. Issued certificates stay valid and keep verifying unless you revoke them.
      </p>
      <Button type="submit" variant="danger" disabled={suspending}>{suspending ? "Suspending…" : "Suspend organizer"}</Button>
    </form>
  );
}
