"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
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
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const code = digits.join("");
  const codeInputs = useRef<Array<HTMLInputElement | null>>([]);
  const [reqState, reqAction, requesting] = useActionState(requestOtpAction, null);
  const [verState, verAction, verifying] = useActionState(verifyOtpAction, null);
  // The server returns success only after confirming an active registration or attendance record.
  const sent = Boolean(reqState?.ok) && submittedEmail !== null && submittedEmail === email && !requesting;

  useEffect(() => {
    if (verState?.ok) router.refresh();
  }, [verState, router]);

  return (
    <div className="space-y-5">
      {!sent ? (
        <form
          action={(fd) => {
            setSubmittedEmail(String(fd.get("email") ?? ""));
            setDigits(["", "", "", "", "", ""]);
            reqAction(fd);
          }}
          className="space-y-4"
          noValidate
        >
          {reqState?.error && submittedEmail === email && <Notice tone="bad">{reqState.error}</Notice>}
          <Field label="Your registered email" htmlFor="email" hint="Use the same email you registered with or that was used for your event attendance.">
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
          {reqState?.message && submittedEmail === email && <Notice tone="ok">{reqState.message}</Notice>}
          {verState?.error && <Notice tone="bad">{verState.error}</Notice>}
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="code" value={code} />
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-ink">6-digit verification code</legend>
            <div className="grid grid-cols-6 gap-2" role="group" aria-describedby="certificate-code-hint">
              {digits.map((digit, index) => (
                <Input
                  key={index}
                  ref={(element) => { codeInputs.current[index] = element; }}
                  aria-label={`Digit ${index + 1} of 6`}
                  inputMode="numeric"
                  autoComplete={index === 0 ? "one-time-code" : "off"}
                  type="text"
                  maxLength={index === 0 ? 6 : 1}
                  value={digit.trim()}
                  className="h-14 min-h-14 px-0 text-center text-2xl font-semibold tabular-nums sm:h-12 sm:min-h-12"
                  onChange={(event) => {
                    const value = event.currentTarget.value.replace(/\D/g, "");
                    if (!value) {
                      setDigits((current) => current.map((character, position) => position === index ? "" : character));
                      return;
                    }
                    const inserted = value.slice(0, 6 - index);
                    setDigits((current) => {
                      const next = [...current];
                      inserted.split("").forEach((character, offset) => { next[index + offset] = character; });
                      return next;
                    });
                    codeInputs.current[Math.min(index + inserted.length, 5)]?.focus();
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Backspace" && !digits[index] && index > 0) {
                      event.preventDefault();
                      setDigits((current) => current.map((character, position) => position === index - 1 ? "" : character));
                      codeInputs.current[index - 1]?.focus();
                    } else if (event.key === "ArrowLeft" && index > 0) {
                      event.preventDefault();
                      codeInputs.current[index - 1]?.focus();
                    } else if (event.key === "ArrowRight" && index < 5) {
                      event.preventDefault();
                      codeInputs.current[index + 1]?.focus();
                    }
                  }}
                  onPaste={(event) => {
                    const pasted = event.clipboardData.getData("text").replace(/\D/g, "");
                    if (!pasted) return;
                    event.preventDefault();
                    const inserted = pasted.slice(0, 6 - index);
                    setDigits((current) => {
                      const next = [...current];
                      inserted.split("").forEach((character, offset) => { next[index + offset] = character; });
                      return next;
                    });
                    codeInputs.current[Math.min(index + inserted.length, 5)]?.focus();
                  }}
                />
              ))}
            </div>
            <p id="certificate-code-hint" className="text-xs text-muted">Paste the full code into any box; we’ll fill the remaining boxes.</p>
          </fieldset>
          <Button type="submit" className="min-h-12 w-full text-base" disabled={verifying || code.length !== 6}>
            {verifying ? "Verifying…" : "Verify"}
          </Button>
          <Button type="button" variant="ghost" className="w-full" onClick={() => { setSubmittedEmail(null); setDigits(["", "", "", "", "", ""]); }}>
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
