"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  LayoutDashboard, 
  Users, 
  UserCheck, 
  FileBadge, 
  UserPlus, 
  Settings,
  Mic,
  Calendar,
  HelpCircle
} from "lucide-react";

interface EventNavigationProps {
  eventId: string;
}

const NAV_ITEMS = [
  { href: "", label: "Overview", icon: LayoutDashboard },
  { href: "/participants", label: "Participants", icon: Users },
  { href: "/attendance", label: "Attendance", icon: UserCheck },
  { href: "/certificate", label: "Certificate", icon: FileBadge },
  { href: "/registration", label: "Registration", icon: UserPlus },
  { href: "/speakers", label: "Speakers", icon: Mic },
  { href: "/schedule", label: "Schedule", icon: Calendar },
  { href: "/faq", label: "FAQ", icon: HelpCircle },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function EventNavigation({ eventId }: EventNavigationProps) {
  const pathname = usePathname();
  const basePath = `/organizer/events/${eventId}`;

  return (
    <nav className="mb-6 border-b border-line">
      <div className="-mb-px flex gap-1 overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const href = `${basePath}${item.href}`;
          const isActive = item.href === "" 
            ? pathname === basePath 
            : pathname.startsWith(href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={href}
              className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                isActive
                  ? "border-brand text-brand"
                  : "border-transparent text-muted hover:border-line hover:text-ink"
              }`}
            >
              <Icon className="size-4" aria-hidden />
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
