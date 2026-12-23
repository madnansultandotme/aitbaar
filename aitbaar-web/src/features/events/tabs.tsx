"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { slug: "", label: "Overview" },
  { slug: "/participants", label: "Participants" },
  { slug: "/registration", label: "Registration" },
  { slug: "/attendance", label: "Attendance" },
  { slug: "/certificate", label: "Certificate" },
  { slug: "/settings", label: "Settings" },
];

export function EventTabs({ eventId }: { eventId: string }) {
  const pathname = usePathname();
  const base = `/organizer/events/${eventId}`;
  return (
    <nav aria-label="Event sections" className="flex gap-1 overflow-x-auto border-b border-line">
      {TABS.map((t) => {
        const href = base + t.slug;
        const active = t.slug === "" ? pathname === base : pathname.startsWith(href);
        return (
          <Link
            key={t.slug}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap ${
              active ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
