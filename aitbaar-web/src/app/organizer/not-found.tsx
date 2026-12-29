import { NotFoundView } from "@/components/error-views";

export default function OrganizerNotFound() {
  return (
    <NotFoundView homeHref="/organizer" homeLabel="Back to workspace" extra={{ href: "/organizer/events", label: "All events" }} />
  );
}
