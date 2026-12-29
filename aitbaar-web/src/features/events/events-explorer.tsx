"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  ExternalLink,
  LayoutGrid,
  List,
  MapPin,
  QrCode,
  UserCheck,
  Users,
} from "lucide-react";
import { Badge, ButtonLink, Card, ProgressBar, Select, TableWrap, td, th } from "@/components/ui";
import { EmptyStateIllustration, EventCover } from "@/components/visual";
import { EventStatusBadge } from "@/features/events/status-badge";
import type { EventCategory, EventStatus } from "@/generated/prisma/client";

export interface OrganizerEventRow {
  id: string;
  name: string;
  slug: string;
  date: string;
  location: string | null;
  city: string | null;
  category: EventCategory;
  status: EventStatus;
  attendanceStatus: "OPEN" | "CLOSED";
  heroImage: string | null;
  registrationCapacity: number | null;
  present: number;
  registered: number;
  certificates: number;
  daysCount: number;
  isPublic: boolean;
  publicPath: string;
}

type StatusFilter = "ALL" | "LIVE" | "PUBLISHED" | "DRAFT" | "COMPLETED" | "CANCELLED";
type SortKey = "date" | "registered" | "present" | "name";
type ViewMode = "grid" | "table";

const FILTER_OPTIONS: { key: StatusFilter; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "LIVE", label: "Live / Open" },
  { key: "PUBLISHED", label: "Published" },
  { key: "DRAFT", label: "Draft" },
  { key: "COMPLETED", label: "Completed" },
  { key: "CANCELLED", label: "Cancelled" },
];

function matchesFilter(event: OrganizerEventRow, filter: StatusFilter): boolean {
  if (filter === "ALL") return true;
  if (filter === "LIVE") {
    return (
      event.attendanceStatus === "OPEN" ||
      event.status === "ONGOING" ||
      event.status === "ATTENDANCE_OPEN"
    );
  }
  return event.status === filter;
}

function formatDateShort(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));
}

function eventCardAction(e: OrganizerEventRow): { label: string; href: string } {
  if (e.attendanceStatus === "OPEN" || e.status === "ATTENDANCE_OPEN") {
    return { label: "Manage attendance", href: `/organizer/events/${e.id}/attendance` };
  }
  if (e.status === "DRAFT") {
    return { label: "Continue setup", href: `/organizer/events/${e.id}` };
  }
  if (e.status === "COMPLETED") {
    return { label: "View results", href: `/organizer/events/${e.id}` };
  }
  if (e.registered > 0) {
    return { label: "View attendees", href: `/organizer/events/${e.id}/participants` };
  }
  return { label: "Manage event", href: `/organizer/events/${e.id}` };
}

export function EventsExplorer({
  events,
  hasMorePages,
}: {
  events: OrganizerEventRow[];
  hasMorePages: boolean;
}) {
  const [view, setView] = useState<ViewMode>("grid");
  const [filter, setFilter] = useState<StatusFilter>("ALL");
  const [sort, setSort] = useState<SortKey>("date");

  const counts = useMemo(() => {
    const map: Record<StatusFilter, number> = {
      ALL: events.length,
      LIVE: 0,
      PUBLISHED: 0,
      DRAFT: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };
    for (const e of events) {
      if (matchesFilter(e, "LIVE")) map.LIVE++;
      if (e.status === "PUBLISHED") map.PUBLISHED++;
      if (e.status === "DRAFT") map.DRAFT++;
      if (e.status === "COMPLETED") map.COMPLETED++;
      if (e.status === "CANCELLED") map.CANCELLED++;
    }
    return map;
  }, [events]);

  const visible = useMemo(() => {
    const list = events.filter((e) => matchesFilter(e, filter));
    const sorted = [...list];
    switch (sort) {
      case "registered":
        sorted.sort((a, b) => b.registered - a.registered);
        break;
      case "present":
        sorted.sort((a, b) => b.present - a.present);
        break;
      case "name":
        sorted.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case "date":
      default:
        sorted.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        break;
    }
    return sorted;
  }, [events, filter, sort]);

  return (
    <div className="space-y-4">
      {/* Interactive filter, sort, and view toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter events by status">
          {FILTER_OPTIONS.map((opt) => {
            const count = counts[opt.key];
            if (opt.key !== "ALL" && count === 0 && filter !== opt.key) return null;
            const active = filter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setFilter(opt.key)}
                aria-pressed={active}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-[color,background-color,border-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  active
                    ? "border-brand bg-brand text-white"
                    : "border-line bg-surface/60 text-muted hover:border-brand/40 hover:bg-brand-soft/60 hover:text-ink"
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums leading-none ${
                    active ? "bg-white/20 text-white" : "bg-white text-muted"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <label className="flex items-center gap-2 text-xs font-medium text-muted">
            <span className="sr-only">Sort events</span>
            <Select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              wrapperClassName="w-40"
              className="min-h-9 py-1 text-xs font-semibold"
            >
              <option value="date">Newest date</option>
              <option value="registered">Most registered</option>
              <option value="present">Most present</option>
              <option value="name">Name (A–Z)</option>
            </Select>
          </label>

          <div
            className="inline-flex rounded-lg border border-line bg-surface p-0.5"
            role="group"
            aria-label="Event view mode"
          >
            <button
              type="button"
              onClick={() => setView("grid")}
              aria-pressed={view === "grid"}
              aria-label="Card view"
              className={`grid size-8 place-items-center rounded-md transition-[color,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-brand ${
                view === "grid" ? "bg-white text-brand shadow-xs" : "text-muted hover:text-ink"
              }`}
            >
              <LayoutGrid className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setView("table")}
              aria-pressed={view === "table"}
              aria-label="Table view"
              className={`grid size-8 place-items-center rounded-md transition-[color,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-brand ${
                view === "table" ? "bg-white text-brand shadow-xs" : "text-muted hover:text-ink"
              }`}
            >
              <List className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      </div>

      {hasMorePages && filter !== "ALL" && (
        <p className="text-xs text-muted">
          Showing matching events from the current page. Use the search bar above to search across all pages.
        </p>
      )}

      {visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-white/80 px-6 py-10 text-center">
          <EmptyStateIllustration variant="events" className="mb-3 h-20" />
          <p className="text-base font-semibold text-ink">No events in this filter</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
            Switch back to All events to view every event on this page.
          </p>
          <button
            type="button"
            onClick={() => setFilter("ALL")}
            className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg border border-line bg-white px-4 text-sm font-semibold text-ink transition-colors hover:border-brand/40 hover:bg-surface"
          >
            Show all events
          </button>
        </div>
      ) : view === "grid" ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((e) => {
            const locationText = e.location || e.city;
            const turnoutPct = e.registered > 0 ? Math.round((e.present / e.registered) * 100) : 0;
            const capText = e.registrationCapacity ? `${e.registered} / ${e.registrationCapacity}` : String(e.registered);

            return (
              <li key={e.id}>
                <Card className="group flex h-full flex-col overflow-hidden transition-[border-color,box-shadow] duration-150 hover:border-brand/35 hover:shadow-sm">
                  <Link href={`/organizer/events/${e.id}`} className="block focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand">
                    <EventCover
                      src={e.heroImage}
                      category={e.category}
                      date={e.date}
                      aspect="aspect-[16/9]"
                    >
                      <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                        <EventStatusBadge status={e.status} />
                        {e.attendanceStatus === "OPEN" && e.status !== "ATTENDANCE_OPEN" && (
                          <Badge tone="ok" pulse>Live</Badge>
                        )}
                      </div>
                    </EventCover>
                  </Link>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/organizer/events/${e.id}`}
                        className="line-clamp-2 text-base font-bold leading-snug text-ink underline decoration-line underline-offset-4 transition-colors group-hover:text-brand group-hover:decoration-brand"
                      >
                        {e.name}
                      </Link>
                      <ArrowUpRight
                        className="mt-0.5 size-4 shrink-0 text-brand/70 transition-colors duration-150 group-hover:text-brand"
                        aria-hidden
                      />
                    </div>

                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="size-3.5 shrink-0 text-brand" aria-hidden />
                        {formatDateShort(e.date)}
                        {e.daysCount > 1 && ` · ${e.daysCount} days`}
                      </span>
                      {locationText && (
                        <span className="inline-flex min-w-0 items-center gap-1">
                          <MapPin className="size-3.5 shrink-0 text-brand" aria-hidden />
                          <span className="truncate">{locationText}</span>
                        </span>
                      )}
                    </div>

                    {/* Compact at-a-glance attendance strip */}
                    <div className="mt-4 space-y-1.5">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="inline-flex items-center gap-1 text-muted">
                          <Users className="size-3.5" aria-hidden />
                          <strong className="font-semibold text-ink">{capText}</strong> going
                        </span>
                        <span className="inline-flex items-center gap-1 text-muted">
                          <UserCheck className="size-3.5" aria-hidden />
                          <strong className="font-semibold text-ink">{e.present}</strong>
                          {e.registered > 0 && ` (${turnoutPct}%)`}
                        </span>
                      </div>
                      {e.registered > 0 && (
                        <ProgressBar value={e.present} max={e.registered} label={`${e.name} attendance`} />
                      )}
                    </div>

                    <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-4">
                      {(() => {
                        const cta = eventCardAction(e);
                        const isLive = e.attendanceStatus === "OPEN" || e.status === "ATTENDANCE_OPEN";
                        return (
                          <ButtonLink
                            variant={isLive ? "primary" : "secondary"}
                            href={cta.href}
                            className="min-h-9 flex-1 px-3 text-xs"
                          >
                            {cta.label}
                          </ButtonLink>
                        );
                      })()}
                      <ButtonLink
                        variant="secondary"
                        href={`/organizer/events/${e.id}/checkin`}
                        aria-label={`Check-in QR for ${e.name}`}
                        className="min-h-9 px-2.5 text-xs transition-opacity duration-150 sm:opacity-75 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                      >
                        <QrCode className="size-3.5" aria-hidden />
                        QR
                      </ButtonLink>
                      {e.isPublic && (
                        <ButtonLink
                          variant="secondary"
                          href={e.publicPath}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Open public page for ${e.name}`}
                          className="min-h-9 px-2.5 text-xs transition-opacity duration-150 sm:opacity-75 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                        >
                          <ExternalLink className="size-3.5" aria-hidden />
                        </ButtonLink>
                      )}
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Event</th>
              <th className={th}>Date</th>
              <th className={th}>Registered</th>
              <th className={th}>Turnout</th>
              <th className={th}>Certificates</th>
              <th className={th}>Status</th>
              <th className={th}>Quick actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((e) => {
              const pct = e.registered > 0 ? Math.round((e.present / e.registered) * 100) : 0;
              return (
                <tr key={e.id} className="group transition-colors hover:bg-brand-soft/20">
                  <td className={td}>
                    <Link
                      href={`/organizer/events/${e.id}`}
                      className="font-semibold text-ink underline decoration-line underline-offset-4 transition-colors group-hover:text-brand group-hover:decoration-brand"
                    >
                      {e.name}
                    </Link>
                    {(e.location || e.city) && (
                      <p className="mt-0.5 text-xs text-muted">{e.location || e.city}</p>
                    )}
                  </td>
                  <td className={td}>
                    <span className="whitespace-nowrap">{formatDateShort(e.date)}</span>
                    {e.daysCount > 1 && <span className="ml-2 text-xs text-muted">{e.daysCount}d</span>}
                  </td>
                  <td className={`${td} tabular-nums`}>
                    {e.registrationCapacity ? `${e.registered} / ${e.registrationCapacity}` : e.registered}
                  </td>
                  <td className={td}>
                    <div className="min-w-28 space-y-1">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="font-medium text-ink">{e.present}</span>
                        <span className="text-muted">{e.registered > 0 ? `${pct}%` : "—"}</span>
                      </div>
                      {e.registered > 0 && (
                        <ProgressBar value={e.present} max={e.registered} label={`${e.name} attendance`} />
                      )}
                    </div>
                  </td>
                  <td className={`${td} tabular-nums`}>{e.certificates}</td>
                  <td className={td}>
                    <EventStatusBadge status={e.status} />
                  </td>
                  <td className={td}>
                    <div className="flex flex-wrap items-center gap-2">
                      {(() => {
                        const cta = eventCardAction(e);
                        return (
                          <Link
                            href={cta.href}
                            className="inline-flex min-h-8 items-center rounded-md border border-line bg-white px-2.5 text-xs font-semibold text-ink transition-colors hover:border-brand/40 hover:text-brand"
                          >
                            {cta.label}
                          </Link>
                        );
                      })()}
                      <Link href={`/organizer/events/${e.id}/checkin`} className="text-xs font-semibold text-ink/80 underline decoration-line underline-offset-4 transition-colors hover:text-brand hover:decoration-brand">
                        QR
                      </Link>
                      {e.isPublic && (
                        <Link href={e.publicPath} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-xs font-semibold text-brand underline decoration-brand/35 underline-offset-4 transition-colors hover:text-brand-hover hover:decoration-brand" aria-label={`Open public page for ${e.name}`}>
                          <ExternalLink className="size-3.5" aria-hidden />
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      )}
    </div>
  );
}
