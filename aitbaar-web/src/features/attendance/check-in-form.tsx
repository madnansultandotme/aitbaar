"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, Field, Input, Notice } from "@/components/ui";
import { submitKeepingValues } from "@/components/client";
import { markAttendanceAction } from "@/features/certificates/actions";

export function CheckInForm({ token, liveCode = null }: { token: string; liveCode?: string | null }) {
  const [state, action, pending] = useActionState(markAttendanceAction.bind(null, token, liveCode), null);

  if (state?.ok) {
    const info = state.data as { dayNumber?: number; totalDays?: number; dayLabel?: string | null } | undefined;
    const multi = (info?.totalDays ?? 1) > 1;
    return (
      <div className="space-y-3">
        <Notice tone="ok">
          <p className="text-base font-semibold">Attendance marked successfully.</p>
          <p className="mt-1">
            {multi && info?.dayNumber
              ? `You are checked in for day ${info.dayNumber} of ${info.totalDays}${info.dayLabel ? ` · ${info.dayLabel}` : ""}. You can generate your certificates once they are available.`
              : "You are checked in. After the event you can generate your certificate."}
          </p>
        </Notice>
        <Link href="/certificates" className="block text-center text-sm font-medium text-brand underline">
          Go to certificates
        </Link>
      </div>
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
        {pending ? "Checking…" : "Mark me present"}
      </Button>
    </form>
  );
}
