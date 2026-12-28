"use client";

import { useActionState } from "react";
import { CalendarDays, Layers3, Presentation } from "lucide-react";
import { Button, Notice } from "@/components/ui";
import { completeOnboardingAction } from "./actions";

const choices = [
  {
    value: "ATTEND_EVENTS",
    title: "Attend events",
    description: "Register for events, check in, and access certificates for events you attend.",
    Icon: CalendarDays,
  },
  {
    value: "HOST_EVENTS",
    title: "Host events",
    description: "Create events, manage registrations, record attendance, and offer certificates.",
    Icon: Presentation,
  },
  {
    value: "BOTH",
    title: "Both",
    description: "I plan to attend events and organize events of my own.",
    Icon: Layers3,
  },
] as const;

export function OnboardingForm() {
  const [state, action, pending] = useActionState(completeOnboardingAction, null);

  return (
    <form action={action} className="space-y-5">
      {state?.error && <Notice tone="bad">{state.error}</Notice>}
      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-semibold text-ink">What do you want to do?</legend>
        {choices.map(({ value, title, description, Icon }) => (
          <label
            key={value}
            className="flex min-h-20 cursor-pointer items-start gap-3 rounded-xl border border-line bg-white p-4 transition-colors hover:border-brand/50 has-[:checked]:border-brand has-[:checked]:bg-brand-soft/50 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand"
          >
            <input
              type="radio"
              name="intent"
              value={value}
              required
              className="mt-1 size-4 shrink-0 accent-brand"
            />
            <Icon className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
            <span>
              <span className="block font-semibold text-ink">{title}</span>
              <span className="mt-0.5 block text-sm leading-relaxed text-muted">{description}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <Button type="submit" className="min-h-12 w-full text-base" disabled={pending}>
        {pending ? "Saving your preferences…" : "Continue to dashboard"}
      </Button>
      <p className="text-center text-xs text-muted">
        Your dashboard links will appear as you create events or record attendance.
      </p>
    </form>
  );
}
