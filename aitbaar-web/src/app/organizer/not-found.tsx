import { NotFoundView } from "@/components/error-views";

export default function OrganizerNotFound() {
  return (
    <NotFoundView homeHref="/organizer" homeLabel="Back to dashboard" extra={{ href: "/organizer/events", label: "All events" }} />
  );
}
