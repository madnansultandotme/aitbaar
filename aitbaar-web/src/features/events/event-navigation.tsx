"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calendar,
  FileBadge,
  HelpCircle,
  LayoutDashboard,
  Mic,
  Settings,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";

interface EventNavigationProps {
  eventId: string;
  counts?: {
    participants?: number;
    pending?: number;
  };
}

const CORE_ITEMS = [
  { href: "", label: "Overview", icon: LayoutDashboard },
  { href: "/participants", label: "Participants", icon: Users },
  { href: "/attendance", label: "Attendance", icon: UserCheck },
  { href: "/certificate", label: "Certificates", icon: FileBadge },
  { href: "/registration", label: "Registration", icon: UserPlus },
] as const;

const CONTENT_ITEMS = [
  { href: "/speakers", label: "Speakers", icon: Mic },
  { href: "/schedule", label: "Schedule", icon: Calendar },
  { href: "/faq", label: "FAQ", icon: HelpCircle },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function EventNavigation({ eventId, counts }: EventNavigationProps) {
  const pathname = usePathname();
  const basePath = `/organizer/events/${eventId}`;

  const renderTab = (item: { readonly href: string; readonly label: string; readonly icon: typeof LayoutDashboard }) => {
    const href = `${basePath}${item.href}`;
    const isActive = item.href === "" ? pathname === basePath : pathname.startsWith(href);
    const Icon = item.icon;
    const showPendingDot = item.href === "/participants" && (counts?.pending ?? 0) > 0;
    const participantCount = item.href === "/participants" ? counts?.participants : undefined;

    return (
      <Link
        key={item.href}
        href={href}
        aria-current={isActive ? "page" : undefined}
        className={`group relative flex min-h-11 items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium transition-[color,background-color,border-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand ${
          isActive
            ? "border-brand bg-brand-soft/35 font-semibold text-brand"
            : "border-transparent text-muted hover:border-line hover:bg-surface/70 hover:text-ink"
        }`}
      >
        <Icon
          className={`size-4 shrink-0 transition-transform duration-150 ${
            isActive ? "text-brand" : "text-muted group-hover:text-brand"
          }`}
          aria-hidden
        />
        <span>{item.label}</span>
        {typeof participantCount === "number" && (
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none ${
              isActive ? "bg-brand/12 text-brand" : "bg-surface text-muted"
            }`}
          >
            {participantCount}
          </span>
        )}
        {showPendingDot && (
          <span
            className="inline-flex size-2 rounded-full bg-amber-500"
            title={`${counts?.pending} pending approval`}
          >
            <span className="sr-only">({counts?.pending} pending approval)</span>
          </span>
        )}
      </Link>
    );
  };

  return (
    <nav aria-label="Event sections" className="mb-6 rounded-t-xl border-b border-line bg-white/70 md:hidden">
      <div className="-mb-px flex items-center gap-0.5 overflow-x-auto px-1">
        {CORE_ITEMS.map(renderTab)}
        <span aria-hidden className="mx-1.5 h-5 w-px shrink-0 bg-line" />
        {CONTENT_ITEMS.map(renderTab)}
      </div>
    </nav>
  );
}
