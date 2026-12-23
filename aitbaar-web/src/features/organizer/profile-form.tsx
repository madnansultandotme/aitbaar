"use client";

import { useActionState, useState } from "react";
import { Button, Field, Input, Textarea } from "@/components/ui";
import { FormMessage, submitKeepingValues } from "@/components/client";
import { updateProfileAction } from "./actions";

interface Props {
  initial: { displayName: string; slug: string; bio: string; website: string; location: string };
  /** Origin without trailing slash, for the live address preview, for example https://aitbaar.example */
  origin: string;
}

export function ProfileForm({ initial, origin }: Props) {
  const [state, action, pending] = useActionState(updateProfileAction, null);
  const [slug, setSlug] = useState(initial.slug);
  return (
    <form onSubmit={submitKeepingValues(action)} className="max-w-2xl space-y-5">
      <FormMessage state={state} />
      <Field label="Organization or organizer name" htmlFor="displayName" hint="Shown at the top of your public page and on your events.">
        <Input id="displayName" name="displayName" defaultValue={initial.displayName} required minLength={2} maxLength={80} />
      </Field>
      <Field
        label="Page address"
        htmlFor="slug"
        hint="Lowercase letters, numbers and hyphens. Changing it breaks links you have already shared to your organizer page."
      >
        <div className="flex items-center overflow-hidden rounded-md border border-line focus-within:outline-2 focus-within:outline-brand">
          <span className="shrink-0 border-r border-line bg-surface px-3 py-2.5 text-sm text-muted">{origin}/o/</span>
          <input
            id="slug"
            name="slug"
            aria-describedby="slug-hint"
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase())}
            required
            minLength={3}
            maxLength={40}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="min-h-10 w-full min-w-0 bg-white px-3 text-sm outline-none"
          />
        </div>
      </Field>
      <Field label="About" htmlFor="bio" hint="Up to 600 characters. Plain text.">
        <Textarea id="bio" name="bio" rows={5} defaultValue={initial.bio} maxLength={600} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Website" htmlFor="website" hint="Optional. Must start with http or https.">
          <Input id="website" name="website" type="url" inputMode="url" defaultValue={initial.website} maxLength={200} placeholder="https://" />
        </Field>
        <Field label="Location" htmlFor="location">
          <Input id="location" name="location" defaultValue={initial.location} maxLength={100} />
        </Field>
      </div>
      <p className="text-sm text-muted">
        Your email address and phone number are never shown on your public page.
      </p>
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save public page"}</Button>
    </form>
  );
}
