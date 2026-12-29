"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Input, Notice } from "@/components/ui";
import { updateLeaderboardPreferenceAction } from "@/features/certificates/actions";

export function ParticipantLeaderboardPreference({
  enabled,
  displayName,
  suggestedName,
}: {
  enabled: boolean;
  displayName: string;
  suggestedName: string;
}) {
  const router = useRouter();
  const [publicEnabled, setPublicEnabled] = useState(enabled);
  const [state, action, pending] = useActionState(updateLeaderboardPreferenceAction, null);

  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);

  return (
    <form action={action} className="space-y-4 border-t border-line pt-5">
      {state?.error && <Notice tone="bad">{state.error}</Notice>}
      {state?.message && <Notice tone="ok">{state.message}</Notice>}
      <label className="flex cursor-pointer items-start gap-3 text-sm text-ink">
        <input
          type="checkbox"
          name="enabled"
          checked={publicEnabled}
          onChange={(event) => setPublicEnabled(event.currentTarget.checked)}
          className="mt-0.5 size-4 rounded border-line accent-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        />
        <span>
          <span className="block font-medium">Show me on the public participant leaderboard</span>
          <span className="mt-0.5 block text-muted">If enabled, your display name, period-ranked score and event count, community and category counts, lifetime attendance reliability (when available), earned badges and their dates appear publicly. Your email, internal identity, and event-by-event attendance remain private.</span>
        </span>
      </label>
      <Field
        label="Public display name"
        htmlFor="leaderboard-display-name"
        hint="Use a name you’re comfortable sharing. It is only listed while you opt in."
      >
        <Input
          id="leaderboard-display-name"
          name="displayName"
          defaultValue={displayName || suggestedName}
          minLength={2}
          maxLength={40}
          autoComplete="nickname"
          required={publicEnabled}
        />
      </Field>
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Saving…" : "Save privacy settings"}
      </Button>
    </form>
  );
}
