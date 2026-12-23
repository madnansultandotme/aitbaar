"use client";

import { useActionState, useState } from "react";
import { Button, Field, Input, Select } from "@/components/ui";
import { FormMessage, submitKeepingValues } from "@/components/client";
import { FIELD_LABEL, FIXED_FIELDS, type FieldSettings } from "@/lib/registration/settings";
import { registrationSettingsAction } from "./actions";

interface Props {
  eventId: string;
  going: number;
  settings: { enabled: boolean; capacity: number | null; waitlistEnabled: boolean; allowGuestCancel: boolean; fields: FieldSettings };
}

function Toggle({ name, label, hint, checked, onChange }: { name: string; label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start gap-3 text-sm">
      <input type="checkbox" name={name} checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-4 accent-brand" />
      <span>
        <span className="font-medium">{label}</span>
        <span className="block text-muted">{hint}</span>
      </span>
    </label>
  );
}

export function RegistrationSettingsForm({ eventId, going, settings }: Props) {
  const [state, action, pending] = useActionState(registrationSettingsAction.bind(null, eventId), null);
  const [enabled, setEnabled] = useState(settings.enabled);
  const [waitlist, setWaitlist] = useState(settings.waitlistEnabled);
  const [cancel, setCancel] = useState(settings.allowGuestCancel);
  const [capacity, setCapacity] = useState(settings.capacity ? String(settings.capacity) : "");
  const over = capacity !== "" && Number(capacity) > 0 && going > Number(capacity);

  return (
    <form onSubmit={submitKeepingValues(action)} className="space-y-5">
      <FormMessage state={state} />
      <Toggle
        name="enabled"
        label="Accept registrations"
        hint="Shows a Register button on the public event page. CSV import keeps working either way."
        checked={enabled}
        onChange={setEnabled}
      />

      <fieldset className="space-y-3 rounded-lg border border-line p-4">
        <legend className="px-1 text-sm font-semibold">Event capacity</legend>
        <Field label="Maximum guests going" htmlFor="capacity" hint={`Leave blank for no limit. Only Going guests count (${going} now).`}>
          <Input id="capacity" name="capacity" type="number" min={1} max={100000} inputMode="numeric" value={capacity} onChange={(e) => setCapacity(e.target.value)} className="max-w-40" />
        </Field>
        {over && <p className="text-sm text-warn">More guests are already going than this limit. Nobody is removed, but no one new can be approved.</p>}
        <Toggle
          name="waitlistEnabled"
          label="Over-capacity waitlist"
          hint="When the event is full, or every ticket is sold out, new registrations join the waitlist. You approve them by hand."
          checked={waitlist}
          onChange={setWaitlist}
        />
      </fieldset>

      <Toggle
        name="allowGuestCancel"
        label="Let guests cancel"
        hint="Guests can cancel from the certificate portal until they check in. Their seat is freed."
        checked={cancel}
        onChange={setCancel}
      />

      <fieldset className="space-y-3 rounded-lg border border-line p-4">
        <legend className="px-1 text-sm font-semibold">Guest details</legend>
        <p className="text-sm text-muted">Name and email are always required.</p>
        <div className="grid gap-4 sm:grid-cols-3">
          {FIXED_FIELDS.map((f) => (
            <Field key={f} label={FIELD_LABEL[f]} htmlFor={`field_${f}`}>
              <Select id={`field_${f}`} name={`field_${f}`} defaultValue={settings.fields[f]}>
                <option value="OPTIONAL">Optional</option>
                <option value="REQUIRED">Required</option>
                <option value="HIDDEN">Do not ask</option>
              </Select>
            </Field>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save registration settings"}</Button>
        <p className="text-xs text-muted">Changes apply to new registrations.</p>
      </div>
    </form>
  );
}
