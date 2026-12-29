import { redirect } from "next/navigation";

/** The public event directory lives on the homepage. Keep this legacy route usable. */
export default function EventsIndexPage() {
  redirect("/#upcoming-events");
}
