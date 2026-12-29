import Link from "next/link";
import { CalendarDays, MapPin } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { eventPublicPath } from "@/lib/qr";
import { scheduleRangeText } from "@/lib/events/schedule";
import { PUBLIC_PHASE_LABEL, publicEventPhase, type PublicEventPhase } from "@/lib/public-pages";
import type { AttendanceState, EventCategory, EventStatus } from "@/generated/prisma/client";
import { EVENT_CATEGORY_LABEL } from "@/lib/events/categories";

const PHASE_TONE: Record<PublicEventPhase, "ok" | "brand" | "neutral"> = {
  CHECKIN_OPEN: "ok",
  TODAY: "brand",
  UPCOMING: "brand",
  COMPLETED: "neutral",
  PAST: "neutral",
  CANCELLED: "neutral",
};

export function PhaseBadge({
  event,
}: {
  event: { startDate: Date; endDate: Date; status: EventStatus; attendanceStatus: AttendanceState };
}) {
  const phase = publicEventPhase(event);
  return <Badge tone={PHASE_TONE[phase]}>{PUBLIC_PHASE_LABEL[phase]}</Badge>;
}

export function PublicEventCard({
  organizerSlug,
  event,
}: {
  organizerSlug: string;
  event: {
    slug: string;
    name: string;
    category: EventCategory;
    startDate: Date;
    endDate: Date;
    totalDays: number;
    location: string | null;
    status: EventStatus;
    attendanceStatus: AttendanceState;
  };
}) {
  return (
    // The card highlights on hover, so the whole card is the click target: the title link's ::after
    // covers it. Screen readers still hear one link named after the event.
    <Card className="relative p-4 transition-colors focus-within:border-brand hover:border-brand sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-lg font-semibold">
          <Link href={eventPublicPath(organizerSlug, event.slug)} className="text-brand underline after:absolute after:inset-0 after:rounded-lg">
            {event.name}
          </Link>
        </h3>
        <PhaseBadge event={event} />
      </div>
      <p className="mt-2 w-fit rounded-full bg-brand/5 px-2.5 py-1 text-xs font-semibold text-brand">{EVENT_CATEGORY_LABEL[event.category]}</p>
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="size-4" aria-hidden /> {scheduleRangeText(event.startDate, event.endDate)}
          {event.totalDays > 1 ? ` · ${event.totalDays} days` : ""}
        </span>
        {event.location && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-4" aria-hidden /> {event.location}
          </span>
        )}
      </p>
    </Card>
  );
}
