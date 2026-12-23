import type { DbClient } from "@/lib/db/client";
import { validateMinDays } from "@/lib/certificates/completion";

/**
 * Event.attendanceStatus is derived from the days: OPEN when any day is open. It is stored (not computed
 * on the fly) so public pages and dashboards can filter and sort on it. Every change to a day's open or
 * closed state, and every removal of a day, must call this in the same transaction.
 *
 * It also keeps the event's workflow status consistent:
 *   something open  -> ATTENDANCE_OPEN (from PUBLISHED, ONGOING or ATTENDANCE_CLOSED)
 *   nothing open    -> ATTENDANCE_CLOSED (only if it was ATTENDANCE_OPEN)
 */
export async function syncAttendanceState(tx: DbClient, eventId: string): Promise<void> {
  const [open, event] = await Promise.all([
    tx.eventDay.count({ where: { eventId, attendanceStatus: "OPEN" } }),
    tx.event.findUniqueOrThrow({ where: { id: eventId }, select: { status: true } }),
  ]);
  let status = event.status;
  if (open > 0 && (status === "PUBLISHED" || status === "ONGOING" || status === "ATTENDANCE_CLOSED")) status = "ATTENDANCE_OPEN";
  if (open === 0 && status === "ATTENDANCE_OPEN") status = "ATTENDANCE_CLOSED";
  await tx.event.update({
    where: { id: eventId },
    data: { attendanceStatus: open > 0 ? "OPEN" : "CLOSED", status },
  });
}

/**
 * After the number of days changes, the completion certificate settings must still make sense:
 * it needs at least two days, and a minimum cannot exceed the total.
 * Returns the fields to write (empty when nothing needs to change).
 */
export function reconcileCompletionSettings(
  current: { completionEnabled: boolean; completionMinDays: number | null },
  totalDays: number,
): { completionEnabled?: false; completionTemplateId?: null; completionMinDays?: null } {
  if (totalDays < 2) {
    if (!current.completionEnabled && current.completionMinDays == null) return {};
    return { completionEnabled: false, completionTemplateId: null, completionMinDays: null };
  }
  if (current.completionMinDays != null && validateMinDays(current.completionMinDays, totalDays)) {
    return { completionMinDays: null }; // the old minimum no longer fits; fall back to "every day"
  }
  return {};
}
