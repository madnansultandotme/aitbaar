"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, Field, Input, Notice } from "@/components/ui";
import { SuccessState } from "@/components/visual";
import { submitKeepingValues } from "@/components/client";
import { markAttendanceAction } from "@/features/certificates/actions";

export function CheckInForm({ token, liveCode = null }: { token: string; liveCode?: string | null }) {
  const [state, action, pending] = useActionState(markAttendanceAction.bind(null, token, liveCode), null);

  if (state?.ok) {
    const info = state.data as { dayNumber?: number; totalDays?: number; dayLabel?: string | null } | undefined;
    const multi = (info?.totalDays ?? 1) > 1;
    const description =
      multi && info?.dayNumber
        ? `Your participation is now recorded for day ${info.dayNumber} of ${info.totalDays}${info.dayLabel ? ` · ${info.dayLabel}` : ""}. Eligible certificates will appear in your portal.`
        : "Your participation is now recorded. If this event issues certificates, you can claim yours in the participant portal.";

    return (
      <SuccessState
        title="You're checked in"
        description={description}
        action={
          <Link
            href="/certificates"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Go to certificates
          </Link>
        }
      />
    );
  }

  return (
    <form onSubmit={submitKeepingValues(action)} className="space-y-4" noValidate>
      {state?.error && <Notice tone="bad">{state.error}</Notice>}
      <Field label="Enter your registered email" htmlFor="email">
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          required
          className="min-h-12 text-base"
        />
      </Field>
      <Button type="submit" className="min-h-12 w-full text-base" disabled={pending}>
        {pending ? "Checking in…" : "Mark me present"}
      </Button>
    </form>
  );
}
