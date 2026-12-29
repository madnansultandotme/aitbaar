"use client";

import { useActionState } from "react";
import { Button, Field, Input } from "@/components/ui";
import { FormMessage } from "@/components/client";

import { requestOrganizerDeletionAction } from "./actions";

export function AccountDeletionForm({ userId, email }: { userId: string; email: string }) {
  const [state, action, pending] = useActionState(requestOrganizerDeletionAction.bind(null, userId), null);

  return (
    <form action={action} className="space-y-3">
      <FormMessage state={state} />
      <p className="text-sm text-muted">
        This signs the organizer out and hides their public page. Events and issued certificates are retained.
        The account can be restored for 90 days; after that, the scheduled cleanup anonymizes its personal details.
      </p>
      <Field label={`Type ${email} to confirm`} htmlFor="confirmationEmail">
        <Input
          id="confirmationEmail"
          name="confirmationEmail"
          type="email"
          autoComplete="off"
          required
          maxLength={254}
          className="max-w-md"
        />
      </Field>
      <Field label="Reason (optional, kept in the audit log)" htmlFor="deletionReason">
        <Input id="deletionReason" name="reason" maxLength={500} className="max-w-md" />
      </Field>
      <Button type="submit" variant="danger" disabled={pending}>
        {pending ? "Scheduling deletion…" : "Schedule account deletion"}
      </Button>
    </form>
  );
}
