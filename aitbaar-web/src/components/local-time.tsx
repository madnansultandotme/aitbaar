"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** True after hydration. The server renders UTC; the browser re-renders in the viewer's own time zone. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

/** A date and time in the viewer's time zone (UTC, labelled, until the page hydrates). */
export function LocalDateTime({ value }: { value: string | Date }) {
  const hydrated = useHydrated();
  const d = new Date(value);
  const text = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    ...(hydrated ? {} : { timeZone: "UTC" }),
  }).format(d);
  return <time dateTime={d.toISOString()}>{hydrated ? text : `${text} UTC`}</time>;
}

/** `datetime-local` input value (local time, no zone) for an instant. */
export function toLocalInputValue(value: string | Date | null | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/** ISO instant for a `datetime-local` value, interpreted in the browser's time zone. Blank stays blank. */
export function fromLocalInputValue(value: string): string {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}
