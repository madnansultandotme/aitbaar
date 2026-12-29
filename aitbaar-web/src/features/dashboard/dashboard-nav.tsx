"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  FileBadge2,
  Globe,
  History,
  House,
  ImageIcon,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { cx } from "@/components/ui";
import { isNavActive, type DashboardNavItem, type NavIcon } from "./nav-model";

const ICONS: Record<NavIcon, LucideIcon> = {
  home: House,
  settings: Settings,
  dashboard: LayoutDashboard,
  events: CalendarDays,
  templates: ImageIcon,
  certificates: FileBadge2,
  organizers: UsersRound,
  audit: History,
  public: Globe,
  security: ShieldCheck,
};

export function DashboardNav({ items }: { items: DashboardNavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="flex gap-1.5 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible md:pb-0">
      {items.map((item) => {
        const active = isNavActive(item.href, pathname);
        const Icon = ICONS[item.icon];
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cx(
              "group relative flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-[color,background-color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
              active
                ? "bg-brand text-white shadow-xs"
                : "text-muted hover:bg-brand-soft/60 hover:text-ink",
            )}
          >
            <Icon
              className={cx(
                "size-4 shrink-0 transition-transform duration-150",
                active ? "text-white" : "text-muted group-hover:scale-105 group-hover:text-brand",
              )}
              aria-hidden
            />
            <span>{item.label}</span>
            {active && (
              <span
                aria-hidden
                className="ml-auto hidden size-1.5 rounded-full bg-white/80 md:block"
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
