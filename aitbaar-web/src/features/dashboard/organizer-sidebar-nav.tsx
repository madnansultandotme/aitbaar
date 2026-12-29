"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CalendarDays,
  FileBadge,
  FileBadge2,
  Globe,
  HelpCircle,
  ImageIcon,
  LayoutDashboard,
  Mic,
  Plus,
  QrCode,
  Settings,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { cx } from "@/components/ui";
import { isNavActive } from "./nav-model";

export interface OrganizerSidebarEvent {
  id: string;
  name: string;
  status: string;
}

const WORKSPACE_GROUPS = [
  {
    heading: "Workspace",
    items: [
      { href: "/organizer", label: "Workspace", icon: LayoutDashboard },
      { href: "/organizer/events", label: "Events", icon: CalendarDays },
    ],
  },
  {
    heading: "Operations",
    items: [
      { href: "/organizer/templates", label: "Templates", icon: ImageIcon },
      { href: "/organizer/certificates", label: "Certificates", icon: FileBadge2 },
    ],
  },
  {
    heading: "Presence",
    items: [
      { href: "/organizer/profile", label: "Public page", icon: Globe },
    ],
  },
] as const;

const EVENT_GROUPS = [
  {
    heading: "Journey",
    items: [
      { suffix: "", label: "Overview", icon: LayoutDashboard },
      { suffix: "/registration", label: "Registration", icon: UserPlus },
      { suffix: "/participants", label: "Participants", icon: Users },
      { suffix: "/attendance", label: "Attendance", icon: UserCheck },
      { suffix: "/checkin", label: "Check-in QR", icon: QrCode },
      { suffix: "/certificate", label: "Certificates", icon: FileBadge },
    ],
  },
  {
    heading: "Content & Setup",
    items: [
      { suffix: "/speakers", label: "Speakers", icon: Mic },
      { suffix: "/schedule", label: "Schedule", icon: Calendar },
      { suffix: "/faq", label: "FAQ", icon: HelpCircle },
      { suffix: "/settings", label: "Settings", icon: Settings },
    ],
  },
] as const;

const EVENT_ROUTE_RE = /^\/organizer\/events\/([^/]+)(?:\/|$)/;

export function OrganizerSidebarNav({ events = [] }: { events?: OrganizerSidebarEvent[] }) {
  const pathname = usePathname();
  const match = pathname.match(EVENT_ROUTE_RE);
  const activeEventId = match && match[1] !== "new" ? match[1] : null;
  const activeEvent = activeEventId ? events.find((e) => e.id === activeEventId) : null;

  // Inside an event on desktop, adapt the sidebar to the event context to cut visual noise.
  if (activeEventId) {
    const basePath = `/organizer/events/${activeEventId}`;
    return (
      <div className="space-y-4 px-3 pb-3 md:pb-0">
        {/* Mobile fallback keeps top-level Organizer links and current event context reachable */}
        <nav aria-label="Main" className="flex items-center justify-between gap-2 md:hidden">
          <Link
            href="/organizer/events"
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-ink whitespace-nowrap"
          >
            <ArrowLeft className="size-4" aria-hidden /> All events
          </Link>
          {activeEvent?.name && (
            <span className="min-w-0 truncate text-xs font-semibold text-muted">
              {activeEvent.name}
            </span>
          )}
          <Link
            href="/organizer"
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-muted whitespace-nowrap hover:bg-surface hover:text-ink"
          >
            Home
          </Link>
        </nav>

        {/* Desktop contextual event navigation */}
        <div className="hidden space-y-4 md:block">
          <Link
            href="/organizer/events"
            className="inline-flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-xs font-semibold text-ink/80 underline decoration-line underline-offset-4 transition-colors hover:bg-surface hover:text-brand hover:decoration-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <ArrowLeft className="size-3.5 shrink-0 text-brand" aria-hidden />
            All events
          </Link>

          <div className="rounded-xl border border-line/80 bg-surface/60 px-3 py-2.5">
            <p className="text-[10px] font-semibold tracking-[0.12em] text-brand uppercase">Current event</p>
            <p className="mt-0.5 truncate text-sm font-bold text-ink">
              {activeEvent?.name ?? "Event workspace"}
            </p>
          </div>

          <nav aria-label="Event navigation" className="space-y-4">
            {EVENT_GROUPS.map((group) => (
              <div key={group.heading} className="space-y-1">
                <p className="px-3 text-[10px] font-semibold tracking-[0.12em] text-muted/80 uppercase">
                  {group.heading}
                </p>
                {group.items.map((item) => {
                  const href = `${basePath}${item.suffix}`;
                  const active = item.suffix === "" ? pathname === basePath : pathname.startsWith(href);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={href}
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={cx(
                        "group relative flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-[color,background-color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                        active
                          ? "bg-brand text-white shadow-xs"
                          : "text-muted hover:bg-brand-soft/60 hover:text-ink",
                      )}
                    >
                      <Icon
                        className={cx(
                          "size-4 shrink-0 transition-colors duration-150",
                          active ? "text-white" : "text-muted group-hover:text-brand",
                        )}
                        aria-hidden
                      />
                      <span>{item.label}</span>
                      {active && (
                        <span
                          aria-hidden
                          className="ml-auto size-1.5 rounded-full bg-white/80"
                        />
                      )}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 px-3 pb-3 md:space-y-5 md:pb-0">
      <div className="hidden md:block">
        <Link
          href="/organizer/events/new"
          className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-brand px-3 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-brand-hover active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <Plus className="size-4" aria-hidden />
          New event
        </Link>
      </div>

      {/* Horizontal compact nav on mobile */}
      <nav aria-label="Main" className="flex gap-1.5 overflow-x-auto md:hidden">
        {WORKSPACE_GROUPS.flatMap((g) => g.items as ReadonlyArray<{ readonly href: string; readonly label: string; readonly icon: typeof LayoutDashboard }>).map((item) => {
          const active = isNavActive(item.href, pathname);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cx(
                "flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-[color,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                active ? "bg-brand text-white shadow-xs" : "text-muted hover:bg-brand-soft/60 hover:text-ink",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Conceptual grouped nav on desktop */}
      <nav aria-label="Organizer workspace" className="hidden space-y-5 md:block">
        {WORKSPACE_GROUPS.map((group) => (
          <div key={group.heading} className="space-y-1">
            <p className="px-3 text-[10px] font-semibold tracking-[0.12em] text-muted/80 uppercase">
              {group.heading}
            </p>
            {group.items.map((item) => {
              const active = isNavActive(item.href, pathname);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cx(
                    "group relative flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-[color,background-color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                    active
                      ? "bg-brand text-white shadow-xs"
                      : "text-muted hover:bg-brand-soft/60 hover:text-ink",
                  )}
                >
                  <Icon
                    className={cx(
                      "size-4 shrink-0 transition-colors duration-150",
                      active ? "text-white" : "text-muted group-hover:text-brand",
                    )}
                    aria-hidden
                  />
                  <span>{item.label}</span>
                  {active && (
                    <span
                      aria-hidden
                      className="ml-auto size-1.5 rounded-full bg-white/80"
                    />
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );
}
