import { requirePageEventAccess } from "@/lib/auth/authorization";
import { getEvent } from "@/server/services/event.service";
import { Card } from "@/components/ui";
import { EventForm } from "@/features/events/event-form";
import { updateEventAction } from "@/features/events/actions";
import { formatDateOnly } from "@/lib/events/schedule";
import { PublicPageSettingsWrapper } from "@/features/events/public-page-settings-wrapper";
import { db } from "@/lib/db/client";

export const metadata = { title: "Event settings" };

export default async function EventSettingsPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const user = await requirePageEventAccess(eventId);
  const event = await getEvent(user, eventId);
  
  // Fetch full event for public settings
  const fullEvent = await db.event.findUniqueOrThrow({ where: { id: eventId } });
  
  return (
    <div className="space-y-8">
      <Card className="p-5">
        <h2 className="mb-4 text-base font-semibold">Event information</h2>
        <EventForm
          action={updateEventAction.bind(null, eventId)}
          submitLabel="Save changes"
          lockedDayIds={event.days.filter((d) => d._count.attendances > 0 || d._count.certificates > 0).map((d) => d.id)}
          initial={{
            name: event.name,
            description: event.description ?? "",
            location: event.location ?? "",
            category: event.category,
            certificateCode: event.certificateCode,
            days: event.days.map((d) => ({
              id: d.id,
              date: formatDateOnly(d.date),
              label: d.label ?? "",
              startTime: d.startTime ?? "",
              endTime: d.endTime ?? "",
            })),
          }}
        />
      </Card>
      
      <Card className="p-5">
        <h2 className="mb-4 text-base font-semibold">Public Event Page</h2>
        <PublicPageSettingsWrapper initialEvent={fullEvent} />
      </Card>
      
      <Card className="p-5 text-sm text-muted">
        <h2 className="mb-2 text-base font-semibold text-ink">Attendance and certificates</h2>
        <p>
          Open and close attendance from the Attendance tab, one day at a time. Choose templates and decide which certificates
          participants can get from the Certificate tab. Status changes follow a fixed workflow, so an event cannot skip steps.
        </p>
      </Card>
    </div>
  );
}
