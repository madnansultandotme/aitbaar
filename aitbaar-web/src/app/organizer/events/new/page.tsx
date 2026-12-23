import { requirePageUser } from "@/lib/auth/authorization";
import { BackLink, PageHeader } from "@/components/ui";
import { EventForm } from "@/features/events/event-form";
import { createEventAction } from "@/features/events/actions";

export const metadata = { title: "New event" };

export default async function NewEventPage() {
  await requirePageUser();
  return (
    <>
      <BackLink href="/organizer/events">All events</BackLink>
      <PageHeader
        title="New event"
        description="Choose a single day or several. Attendance is recorded for each day, and details can be edited later in Settings."
      />
      <EventForm action={createEventAction} submitLabel="Create event" showCheckInMode />
    </>
  );
}
