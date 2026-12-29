import Link from "next/link";
import { CalendarDays, MapPin } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { StatusIndicator } from "@/components/visual";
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
  if (phase === "CHECKIN_OPEN") {
    return <StatusIndicator tone="live" label={PUBLIC_PHASE_LABEL[phase]} />;
  }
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
    <Card className="group relative p-4 transition-[border-color,box-shadow] duration-200 focus-within:border-brand hover:border-brand/45 hover:shadow-[0_10px_24px_-20px_rgba(15,23,42,0.28)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <span className="inline-flex w-fit rounded-full border border-brand-border/70 bg-brand-soft/60 px-2.5 py-0.5 text-[11px] font-semibold text-brand">
            {EVENT_CATEGORY_LABEL[event.category]}
          </span>
          <h3 className="mt-2 text-lg font-semibold leading-snug text-ink transition-colors group-hover:text-brand">
            <Link
              href={eventPublicPath(organizerSlug, event.slug)}
              className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none"
            >
              {event.name}
            </Link>
          </h3>
        </div>
        <PhaseBadge event={event} />
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="size-4 text-slate-400" aria-hidden />
          {scheduleRangeText(event.startDate, event.endDate)}
          {event.totalDays > 1 ? ` · ${event.totalDays} days` : ""}
        </span>
        {event.location && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-4 text-slate-400" aria-hidden /> {event.location}
          </span>
        )}
      </p>
    </Card>
  );
}
