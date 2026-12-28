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
              "group relative flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors duration-150",
              active
                ? "bg-brand text-white shadow-xs shadow-brand/15"
                : "text-muted hover:bg-surface hover:text-ink",
            )}
          >
            <Icon 
              className={cx(
                "size-4 shrink-0",
                active ? "text-white" : "text-muted group-hover:text-brand"
              )}
              aria-hidden 
            />
            <span className="relative">
              {item.label}
              {!active && (
                <span className="absolute bottom-0 left-0 h-[2px] w-0 bg-brand transition-all duration-300 ease-out group-hover:w-full" />
              )}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
