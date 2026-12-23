"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui";
import { FormMessage } from "@/components/client";
import type { SubmitResult } from "@/server/services/registration.service";
import { confirmRegistrationAction } from "./public-actions";
import { Result } from "./register-dialog";

/**
 * A button rather than confirming on page load: email security scanners open links automatically, and a
 * GET that registered people would let them confirm registrations nobody asked for.
 */
export function ConfirmRegistration({ token }: { token: string }) {
  const [state, action, pending] = useActionState(confirmRegistrationAction.bind(null, token), null);
  if (state?.ok) return <Result result={state.data as SubmitResult} />;
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <Button type="submit" className="min-h-12 w-full text-base" disabled={pending}>
        {pending ? "Confirming…" : "Confirm my registration"}
      </Button>
    </form>
  );
}
