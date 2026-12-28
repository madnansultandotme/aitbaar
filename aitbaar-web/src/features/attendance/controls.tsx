"use client";

import { Check, Minus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ActionButton } from "@/components/client";
import {
  closeAttendanceAction,
  manualAttendanceAction,
  openAttendanceAction,
  setCheckInLiveCodeAction,
  setCheckInModeAction,
} from "@/features/events/actions";

/**
 * Open or close check-in. For a multi-day event pass the day; a one-day event needs none.
 * `blockedReason` explains a disabled Open button (for example another day is still open).
 */
export function AttendanceToggle({
  eventId,
  dayId,
  dayName,
  open,
  canOpen,
  blockedReason,
}: {
  eventId: string;
  dayId?: string;
  dayName?: string;
  open: boolean;
  canOpen: boolean;
  blockedReason?: string;
}) {
  if (open) {
    return (
      <ActionButton
        variant="danger"
        action={() => closeAttendanceAction(eventId, dayId)}
        confirm={`Close check-in${dayName ? ` for ${dayName}` : ""}? People will no longer be able to check in${dayName ? " on this day" : ""}.`}
      >
        {dayName ? `Close ${dayName}` : "Close attendance"}
      </ActionButton>
    );
  }
  // A disabled button cannot be focused and a tooltip is invisible on touch screens, so the reason is shown as text.
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <ActionButton action={() => openAttendanceAction(eventId, dayId)} disabled={!canOpen}>
        {dayName ? `Open ${dayName}` : "Open attendance"}
      </ActionButton>
      {!canOpen && blockedReason && <span className="text-xs text-muted">{blockedReason}</span>}
    </span>
  );
}

/** Mark one person present or absent on one day (table view, or the single day of a one-day event). */
export function ManualToggle({
  eventId,
  participantId,
  present,
  dayId,
}: {
  eventId: string;
  participantId: string;
  present: boolean;
  dayId?: string;
}) {
  return (
    <ActionButton
      variant="secondary"
      className="min-h-11 px-3 text-sm"
      action={() => manualAttendanceAction(eventId, participantId, !present, dayId)}
      confirm={present ? "Remove this participant's attendance record?" : "Mark this participant as present?"}
    >
      {present ? "Mark absent" : "Mark present"}
    </ActionButton>
  );
}

/** One cell of the all-days matrix. Clicking corrects that person's attendance on that day. */
export function DayCellToggle({
  eventId,
  participantId,
  dayId,
  dayNumber,
  present,
  name,
}: {
  eventId: string;
  participantId: string;
  dayId: string;
  dayNumber: number;
  present: boolean;
  name: string;
}) {
  return (
    <ActionButton
      variant={present ? "primary" : "secondary"}
      className="size-11 min-h-11 px-0"
      action={() => manualAttendanceAction(eventId, participantId, !present, dayId)}
      confirm={present ? `Remove ${name}'s attendance on day ${dayNumber}?` : `Mark ${name} present on day ${dayNumber}?`}
      aria-label={`${name}, day ${dayNumber}: ${present ? "present, click to mark absent" : "absent, click to mark present"}`}
    >
      {present ? <Check className="size-4" aria-hidden /> : <Minus className="size-4" aria-hidden />}
    </ActionButton>
  );
}

/** Switch how people check in. Only possible while no day is open (the server enforces it too). */
export function CheckInModeSwitch({
  eventId,
  mode,
  anyOpen,
}: {
  eventId: string;
  mode: "EVENT_LINK" | "DAY_LINKS";
  anyOpen: boolean;
}) {
  const next = mode === "EVENT_LINK" ? "DAY_LINKS" : "EVENT_LINK";
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <ActionButton
        variant="secondary"
        disabled={anyOpen}
        action={() => setCheckInModeAction(eventId, next)}
        confirm={
          next === "DAY_LINKS"
            ? "Give each day its own link? The current event link will stop working."
            : "Use one link for the whole event? The links for each day will stop working."
        }
      >
        {next === "DAY_LINKS" ? "Use a link for each day" : "Use one link for the whole event"}
      </ActionButton>
      {anyOpen && <span className="text-xs text-muted">Close check-in on every day first</span>}
    </span>
  );
}

/** Require the rotating code from the live check-in screen, so photos and forwarded links stop working. */
export function LiveCodeSwitch({ eventId, on }: { eventId: string; on: boolean }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-line bg-surface p-4">
      <div className="max-w-xl text-sm">
        <p className="font-medium">Live check-in code {on ? "on" : "off"}</p>
        <p className="mt-1 text-muted">
          {on
            ? "People can only check in by scanning the QR on the check-in screen. It changes every minute, so a photo or a forwarded link stops working within minutes. Printed QR codes and copied links open the page but cannot check anyone in."
            : "Anyone with the check-in link can check in a registered email, including from outside the venue. Turn this on to accept only the changing QR shown on the check-in screen."}
        </p>
      </div>
      <ActionButton variant="secondary" action={() => setCheckInLiveCodeAction(eventId, !on)}>
        {on ? "Turn off live code" : "Require live code"}
      </ActionButton>
    </div>
  );
}

/** Keeps live statistics fresh while attendance is open. */
export function AutoRefresh({ enabled, intervalMs = 10000 }: { enabled: boolean; intervalMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, intervalMs);
    return () => clearInterval(id);
  }, [enabled, intervalMs, router]);
  return null;
}
