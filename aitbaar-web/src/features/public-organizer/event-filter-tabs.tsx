"use client";

import { useState } from "react";
import { cx } from "@/components/ui";

export type EventFilter = "all" | "upcoming" | "past";

interface EventFilterTabsProps {
  onFilterChange: (filter: EventFilter) => void;
  counts: {
    all: number;
    upcoming: number;
    past: number;
  };
}

export function EventFilterTabs({ onFilterChange, counts }: EventFilterTabsProps) {
  const [activeFilter, setActiveFilter] = useState<EventFilter>("all");

  const handleFilterChange = (filter: EventFilter) => {
    setActiveFilter(filter);
    onFilterChange(filter);
  };

  const tabs: { filter: EventFilter; label: string; count: number }[] = [
    { filter: "all", label: "All", count: counts.all },
    { filter: "upcoming", label: "Upcoming", count: counts.upcoming },
    { filter: "past", label: "Past", count: counts.past },
  ];

  return (
    <div role="group" aria-label="Filter events by date" className="flex gap-2 overflow-x-auto border-b border-line">
      {tabs.map((tab) => (
        <button
          key={tab.filter}
          type="button"
          onClick={() => handleFilterChange(tab.filter)}
          aria-pressed={activeFilter === tab.filter}
          className={cx(
            "relative inline-flex min-h-11 shrink-0 items-center gap-1.5 px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand",
            activeFilter === tab.filter
              ? "text-brand"
              : "text-muted hover:text-ink"
          )}
        >
          {tab.label}
          <span className="text-xs tabular-nums text-muted">{tab.count}</span>
          {activeFilter === tab.filter && (
            <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-brand" aria-hidden />
          )}
        </button>
      ))}
    </div>
  );
}
