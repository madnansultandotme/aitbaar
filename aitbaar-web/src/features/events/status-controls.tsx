"use client";

import { ActionButton } from "@/components/client";
import { transitionEventAction } from "./actions";
import { EVENT_STATUS_LABEL, EVENT_TRANSITIONS } from "./state";
import type { EventStatus } from "@/generated/prisma/client";

/** Attendance open/close have dedicated controls on the Attendance tab. */
export function EventStatusControls({ eventId, status }: { eventId: string; status: EventStatus }) {
  const next = EVENT_TRANSITIONS[status].filter((s) => s !== "ATTENDANCE_OPEN" && s !== "ATTENDANCE_CLOSED");
  if (next.length === 0) {
    return <p className="text-sm text-muted">No manual status changes are available while the event is {EVENT_STATUS_LABEL[status].toLowerCase()}.</p>;
  }
  return (
    <div className="flex flex-wrap gap-2">
      {next.map((to) => (
        <ActionButton
          key={to}
          variant={to === "CANCELLED" ? "danger" : "secondary"}
          action={() => transitionEventAction(eventId, to)}
          confirm={to === "COMPLETED"
            ? "Mark this event as completed? Attendance will close and confirmed registrations will be snapshotted for reliability metrics."
            : to === "CANCELLED"
              ? "Cancel this event? Registration and check-in will close, and the event will no longer contribute to reputation rankings."
              : undefined}
        >
          Mark as {EVENT_STATUS_LABEL[to].toLowerCase()}
        </ActionButton>
      ))}
    </div>
  );
}
