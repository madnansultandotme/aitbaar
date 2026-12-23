"use client";

import { useActionState, useState } from "react";
import { Button, Input } from "@/components/ui";
import { FormMessage, submitKeepingValues } from "@/components/client";
import { revokeCertificateAction } from "@/features/events/actions";

export function RevokeForm({ certificateId }: { certificateId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(revokeCertificateAction.bind(null, certificateId), null);
  if (!open) {
    return (
      <Button variant="secondary" className="min-h-8 px-3 text-xs" onClick={() => setOpen(true)}>
        Revoke
      </Button>
    );
  }
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-wrap items-center justify-end gap-2">
      <Input name="reason" placeholder="Reason (optional)" aria-label="Revocation reason" className="min-h-8 w-44 text-xs" maxLength={500} />
      <Button type="submit" variant="danger" className="min-h-8 px-3 text-xs" disabled={pending}>
        {pending ? "Revoking…" : "Confirm revoke"}
      </Button>
      <Button type="button" variant="ghost" className="min-h-8 px-3 text-xs" onClick={() => setOpen(false)}>
        Cancel
      </Button>
      <div className="w-full text-left">
        <FormMessage state={state} />
      </div>
    </form>
  );
}
