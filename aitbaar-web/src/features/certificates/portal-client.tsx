"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { Button, ButtonLink, Field, Input, Notice } from "@/components/ui";
import { ActionButton } from "@/components/client";
import { cancelRegistrationAction } from "@/features/registration/public-actions";
import { authClient } from "@/lib/auth/auth-client";
import {
  generateCertificateAction,
  participantSignOutAction,
  requestOtpAction,
  verifyOtpAction,
} from "./actions";

export function VerifyIdentity() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [changed, setChanged] = useState(false);
  const [reqState, reqAction, requesting] = useActionState(requestOtpAction, null);
  const [verState, verAction, verifying] = useActionState(verifyOtpAction, null);
  // The code step shows once a code was requested, until the user chooses a different email.
  const sent = Boolean(reqState?.ok) && !changed;

  useEffect(() => {
    if (verState?.ok) router.refresh();
  }, [verState, router]);

  return (
    <div className="space-y-5">
      {!sent ? (
        <form
          action={(fd) => {
            setChanged(false);
            reqAction(fd);
          }}
          className="space-y-4"
          noValidate
        >
          {reqState?.error && <Notice tone="bad">{reqState.error}</Notice>}
          <Field label="Your registered email" htmlFor="email" hint="We will email you a 6-digit code to confirm it is you.">
            <Input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              required
              className="min-h-12 text-base"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Button type="submit" className="min-h-12 w-full text-base" disabled={requesting}>
            {requesting ? "Sending…" : "Send verification code"}
          </Button>
        </form>
      ) : (
        <form action={verAction} className="space-y-4" noValidate>
          {reqState?.message && <Notice tone="ok">{reqState.message}</Notice>}
          {verState?.error && <Notice tone="bad">{verState.error}</Notice>}
          <input type="hidden" name="email" value={email} />
          <Field label="6-digit code" htmlFor="code">
            <Input
              id="code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              className="min-h-12 text-center text-xl tracking-[0.4em]"
            />
          </Field>
          <Button type="submit" className="min-h-12 w-full text-base" disabled={verifying}>
            {verifying ? "Verifying…" : "Verify"}
          </Button>
          <Button type="button" variant="ghost" className="w-full" onClick={() => setChanged(true)}>
            Use a different email
          </Button>
        </form>
      )}
    </div>
  );
}

export function GenerateButton({
  eventId,
  kind = "DAY",
  dayId,
  label = "Generate certificate",
}: {
  eventId: string;
  kind?: "DAY" | "COMPLETION";
  dayId?: string;
  label?: string;
}) {
  const router = useRouter();
  return (
    <ActionButton
      className="min-h-11"
      action={() => generateCertificateAction(eventId, kind, dayId)}
      onDone={(r) => {
        const id = (r.data as { certificateId?: string } | undefined)?.certificateId;
        if (id) router.refresh();
      }}
    >
      {label}
    </ActionButton>
  );
}

export function DownloadLink({ certificateId }: { certificateId: string }) {
  return (
    <ButtonLink href={`/api/certificates/${certificateId}/file`} prefetch={false} variant="secondary" className="min-h-11">
      Download PDF
    </ButtonLink>
  );
}

export function PortalSignOut() {
  const router = useRouter();
  return (
    <Button
      variant="ghost"
      onClick={async () => {
        await participantSignOutAction();
        await authClient.signOut();
        router.replace("/certificates");
        router.refresh();
      }}
    >
      Not you? Sign out
    </Button>
  );
}

/** The guest cancels their own registration (allowed by the organizer, and only before they check in). */
export function CancelRegistrationButton({ eventId, eventName }: { eventId: string; eventName: string }) {
  return (
    <ActionButton
      variant="ghost"
      action={() => cancelRegistrationAction(eventId)}
      confirm={`Cancel your registration for ${eventName}? Your place will be given up.`}
    >
      Cancel registration
    </ActionButton>
  );
}
