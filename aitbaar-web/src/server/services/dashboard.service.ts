import { db } from "@/lib/db/client";
import { getParticipantForAccount } from "./participant-access.service";

/** Workspace switches reflect real activity, not the user's original signup role or intent. */
export async function getMemberDashboardAvailability(user: { id: string; emailVerified: boolean }) {
  const [eventCount, participant] = await Promise.all([
    db.event.count({ where: { createdById: user.id } }),
    user.emailVerified ? getParticipantForAccount(user.id) : Promise.resolve(null),
  ]);

  const attendanceCount = participant
    ? await db.attendance.count({ where: { participantId: participant.id, status: "PRESENT" } })
    : 0;

  return {
    hosting: eventCount > 0,
    attending: attendanceCount > 0,
  };
}
