"use client";

import { useActionState } from "react";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { EVENT_CATEGORY_LABEL, EVENT_CATEGORY_OPTIONS } from "@/lib/events/categories";
import type { EventCategory } from "@/generated/prisma/client";
import { FormMessage, submitKeepingValues } from "@/components/client";
import type { FormState } from "@/features/form-state";
import { ScheduleEditor, type ScheduleRow } from "./schedule-editor";

export interface EventFormValues {
  name: string;
  description: string;
  location: string;
  category: EventCategory;
  certificateCode: string;
  days: ScheduleRow[];
}

export function EventForm({
  action,
  initial,
  submitLabel,
  lockedDayIds,
  showCheckInMode = false,
}: {
  action: (prev: FormState | null, fd: FormData) => Promise<FormState>;
  initial?: Partial<EventFormValues>;
  submitLabel: string;
  /** Days that have check-ins or certificates (cannot be removed). */
  lockedDayIds?: string[];
  /** Offer the check-in link choice. Only for creating an event. */
  showCheckInMode?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form onSubmit={submitKeepingValues(formAction)} className="max-w-2xl space-y-5">
      <FormMessage state={state} />
      <Field label="Event name" htmlFor="name">
        <Input id="name" name="name" defaultValue={initial?.name} required maxLength={150} />
      </Field>
      <Field label="Description" htmlFor="description">
        <Textarea id="description" name="description" rows={4} defaultValue={initial?.description} maxLength={2000} />
      </Field>
      <ScheduleEditor initial={initial?.days} lockedIds={lockedDayIds} showCheckInMode={showCheckInMode} />
      <Field label="Location" htmlFor="location">
        <Input id="location" name="location" defaultValue={initial?.location} maxLength={200} />
      </Field>
      <Field label="Category" htmlFor="category" hint="Choose the closest fit. This helps people discover events and builds reliable community participation history.">
        <Select id="category" name="category" defaultValue={initial?.category ?? "OTHER"} required>
          {EVENT_CATEGORY_OPTIONS.map(([value]) => (
            <option key={value} value={value}>{EVENT_CATEGORY_LABEL[value]}</option>
          ))}
        </Select>
      </Field>
      <Field
        label="Certificate code"
        htmlFor="certificateCode"
        hint="2–6 letters or digits used in certificate IDs, for example HKD gives CERT-HKD-2026-000001. Leave blank to derive it from the name."
      >
        <Input
          id="certificateCode"
          name="certificateCode"
          defaultValue={initial?.certificateCode}
          maxLength={6}
          className="max-w-40 uppercase"
        />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
