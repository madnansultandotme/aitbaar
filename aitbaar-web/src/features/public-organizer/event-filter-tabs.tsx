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
    <div className="flex gap-2 border-b border-line">
      {tabs.map((tab) => (
        <button
          key={tab.filter}
          type="button"
          onClick={() => handleFilterChange(tab.filter)}
          className={cx(
            "px-4 py-2 text-sm font-medium transition-colors relative",
            activeFilter === tab.filter
              ? "text-brand"
              : "text-muted hover:text-ink"
          )}
        >
          {tab.label}
          {activeFilter === tab.filter && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand" />
          )}
        </button>
      ))}
    </div>
  );
}
