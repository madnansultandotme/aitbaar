"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  FileBadge2,
  Globe,
  ImageIcon,
  LayoutDashboard,
  Plus,
  QrCode,
  Search,
  Settings,
  Users,
  X,
} from "lucide-react";
import type { OrganizerSidebarEvent } from "./organizer-sidebar-nav";

interface PaletteItem {
  id: string;
  group: "Actions" | "Workspace" | "Events";
  label: string;
  meta?: string;
  href: string;
  icon: typeof LayoutDashboard;
}

const STATIC_ITEMS: PaletteItem[] = [
  { id: "new-event", group: "Actions", label: "Create an event", meta: "Start a new gathering", href: "/organizer/events/new", icon: Plus },
  { id: "new-template", group: "Actions", label: "New certificate template", meta: "Upload background & fields", href: "/organizer/templates/new", icon: ImageIcon },
  { id: "ws-home", group: "Workspace", label: "Organizer workspace", meta: "Now, next & overview", href: "/organizer", icon: LayoutDashboard },
  { id: "ws-events", group: "Workspace", label: "All events", meta: "Browse, filter & manage", href: "/organizer/events", icon: CalendarDays },
  { id: "ws-certs", group: "Workspace", label: "Issued certificates", meta: "Verify & browse records", href: "/organizer/certificates", icon: FileBadge2 },
  { id: "ws-templates", group: "Workspace", label: "Certificate templates", meta: "Reusable designs", href: "/organizer/templates", icon: ImageIcon },
  { id: "ws-profile", group: "Workspace", label: "Public organizer page", meta: "Profile & share link", href: "/organizer/profile", icon: Globe },
  { id: "ws-leaderboard", group: "Workspace", label: "Organizer leaderboard", meta: "Community impact rankings", href: "/leaderboard?tab=organizers", icon: BarChart3 },
  { id: "ws-settings", group: "Workspace", label: "Account settings", meta: "Security & preferences", href: "/settings", icon: Settings },
];

export function OrganizerCommandPalette({ events = [] }: { events?: OrganizerSidebarEvent[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const allItems = useMemo<PaletteItem[]>(() => {
    const eventItems: PaletteItem[] = events.flatMap((e) => [
      {
        id: `ev-${e.id}`,
        group: "Events",
        label: e.name,
        meta: e.status.replace(/_/g, " ").toLowerCase(),
        href: `/organizer/events/${e.id}`,
        icon: CalendarDays,
      },
      {
        id: `ev-guests-${e.id}`,
        group: "Events",
        label: `${e.name} — Participants`,
        meta: "Guest list",
        href: `/organizer/events/${e.id}/participants`,
        icon: Users,
      },
      {
        id: `ev-qr-${e.id}`,
        group: "Events",
        label: `${e.name} — Check-in QR`,
        meta: "Open check-in screen",
        href: `/organizer/events/${e.id}/checkin`,
        icon: QrCode,
      },
    ]);
    return [...STATIC_ITEMS, ...eventItems];
  }, [events]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Default view: compact set of actions, workspace links, and up to 5 events
      return [
        ...STATIC_ITEMS.slice(0, 7),
        ...events.slice(0, 5).map<PaletteItem>((e) => ({
          id: `ev-${e.id}`,
          group: "Events",
          label: e.name,
          meta: e.status.replace(/_/g, " ").toLowerCase(),
          href: `/organizer/events/${e.id}`,
          icon: CalendarDays,
        })),
      ];
    }
    return allItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.meta?.toLowerCase().includes(q) ?? false) ||
        item.group.toLowerCase().includes(q),
    );
  }, [allItems, events, query]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const handleInputKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (filtered.length === 0 ? 0 : (i + 1) % filtered.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (filtered.length === 0 ? 0 : (i - 1 + filtered.length) % filtered.length));
    } else if (e.key === "Enter" && filtered[activeIndex]) {
      e.preventDefault();
      go(filtered[activeIndex].href);
    }
  };

  const groups: PaletteItem["group"][] = ["Actions", "Events", "Workspace"];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Quick jump (Ctrl+K or Command+K)"
        className="flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border border-line bg-surface/70 px-3 text-xs font-medium text-muted transition-[border-color,background-color,color] duration-150 hover:border-brand/40 hover:bg-white hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <span className="inline-flex items-center gap-2 truncate">
          <Search className="size-3.5 shrink-0" aria-hidden />
          <span>Quick jump…</span>
        </span>
        <kbd className="rounded border border-line bg-white px-1.5 py-0.5 font-sans text-[10px] font-semibold text-muted">
          ⌘K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/45 px-4 pt-[12vh] backdrop-blur-[2px]"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Quick navigation"
        >
          <div
            className="aitbaar-card-shadow-lg w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-line px-4 py-3">
              <Search className="size-4 shrink-0 text-muted" aria-hidden />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={handleInputKey}
                placeholder="Jump to an event, page, or action…"
                className="min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
                aria-label="Search organizer destinations"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close quick jump"
                className="grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-muted">
                  No matching pages or events for “{query}”.
                </p>
              ) : (
                groups.map((group) => {
                  const groupItems = filtered.filter((i) => i.group === group);
                  if (groupItems.length === 0) return null;
                  return (
                    <div key={group} className="mb-2 last:mb-0">
                      <p className="px-3 py-1.5 text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
                        {group}
                      </p>
                      <ul>
                        {groupItems.map((item) => {
                          const idx = filtered.findIndex((f) => f.id === item.id);
                          const active = idx === activeIndex;
                          const Icon = item.icon;
                          return (
                            <li key={item.id}>
                              <Link
                                href={item.href}
                                onClick={() => setOpen(false)}
                                onMouseEnter={() => setActiveIndex(idx)}
                                className={`flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                                  active ? "bg-brand-soft text-brand" : "text-ink hover:bg-surface"
                                }`}
                              >
                                <span className="flex min-w-0 items-center gap-2.5">
                                  <Icon className="size-4 shrink-0" aria-hidden />
                                  <span className="truncate font-medium">{item.label}</span>
                                </span>
                                <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted">
                                  {item.meta && <span className="hidden capitalize sm:inline">{item.meta}</span>}
                                  <ArrowRight className="size-3.5" aria-hidden />
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })
              )}
            </div>
            <div className="flex items-center justify-between border-t border-line bg-surface/50 px-4 py-2 text-[11px] text-muted">
              <span>Use ↑↓ to move, Enter to open</span>
              <span>Esc to close</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
