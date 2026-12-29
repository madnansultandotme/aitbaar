"use client";

import { useState } from "react";
import { Badge, TableWrap, td, th, formatDateTime } from "@/components/ui";
import { DayCellToggle, ManualToggle } from "@/features/attendance/controls";
import { BulkControls } from "@/features/attendance/bulk-controls";

interface AttendanceTableProps {
  eventId: string;
  items: Array<{
    participantId: string;
    name: string;
    email: string;
    organization: string | null;
    daysAttended: number;
    registeredDays?: number[]; // Add this to show which days they registered for
    perDay: Array<{ dayId: string; present: boolean; checkedInAt: Date | null }>;
    status: "PRESENT" | "ABSENT";
    checkedInAt: Date | null;
  }>;
  days: Array<{
    id: string;
    dayNumber: number;
    label: string | null;
    date: Date;
    attendanceStatus: string;
    attendanceToken: string | null;
  }>;
  chosenDayId: string | null;
  multi: boolean;
}

export function AttendanceTable({ eventId, items, days, chosenDayId, multi }: AttendanceTableProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(items.map((p) => p.participantId)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectOne = (participantId: string, checked: boolean) => {
    const next = new Set(selectedIds);
    if (checked) {
      next.add(participantId);
    } else {
      next.delete(participantId);
    }
    setSelectedIds(next);
  };

  const allSelected = items.length > 0 && items.every((p) => selectedIds.has(p.participantId));
  const someSelected = items.some((p) => selectedIds.has(p.participantId)) && !allSelected;

  return (
    <>
      <BulkControls
        eventId={eventId}
        selectedIds={Array.from(selectedIds)}
        dayId={chosenDayId ?? undefined}
        onClearSelection={() => setSelectedIds(new Set())}
      />

      {multi && !chosenDayId ? (
        // All days: one column per day. Keep participant names visible while the day columns scroll.
        <TableWrap>
          <thead>
            <tr>
              <th className={`${th} sticky left-0 z-20 w-16 min-w-16 px-2`}>
                <label className="grid size-11 cursor-pointer place-items-center">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    ref={(input) => {
                      if (input) input.indeterminate = someSelected;
                    }}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    aria-label="Select all participants"
                    className="size-5 cursor-pointer rounded border-line"
                  />
                </label>
              </th>
              <th className={`${th} sticky left-16 z-10 min-w-[12rem]`}>Name</th>
              <th className={th}>Email</th>
              <th className={th}>Registered Days</th>
              {days.map((d) => (
                <th key={d.id} className={`${th} text-center`}>
                  Day {d.dayNumber}
                </th>
              ))}
              <th className={`${th} text-center`}>Days attended</th>
            </tr>
          </thead>
          <tbody>
            {items.map((p) => {
              const selected = selectedIds.has(p.participantId);
              const rowBg = selected ? "bg-brand-soft/40" : "hover:bg-brand-soft/20";
              const stickyBg = selected ? "bg-[#eef5f3]" : "bg-white group-hover:bg-[#f6faf9]";
              return (
                <tr key={p.participantId} className={`group transition-colors duration-150 ${rowBg}`}>
                  <td className={`${td} sticky left-0 z-10 w-16 min-w-16 px-2 transition-colors duration-150 ${stickyBg}`}>
                    <label className="grid size-11 cursor-pointer place-items-center">
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={(e) => handleSelectOne(p.participantId, e.target.checked)}
                        aria-label={`Select ${p.name}`}
                        className="size-5 cursor-pointer rounded border-line accent-brand"
                      />
                    </label>
                  </td>
                  <td className={`${td} sticky left-16 z-10 min-w-[12rem] font-medium text-ink transition-colors duration-150 ${stickyBg}`}>{p.name}</td>
                  <td className={`${td} text-muted`}>{p.email}</td>
                  <td className={td}>
                    {p.registeredDays && p.registeredDays.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {p.registeredDays.map((dayNum) => (
                          <Badge key={dayNum} tone="neutral">
                            <span className="text-xs">Day {dayNum}</span>
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-muted">All days</span>
                    )}
                  </td>
                  {days.map((d) => {
                    const cell = p.perDay.find((x) => x.dayId === d.id);
                    return (
                      <td key={d.id} className={`${td} text-center`} title={cell?.checkedInAt ? formatDateTime(cell.checkedInAt) : undefined}>
                        <DayCellToggle
                          eventId={eventId}
                          participantId={p.participantId}
                          dayId={d.id}
                          dayNumber={d.dayNumber}
                          present={Boolean(cell?.present)}
                          name={p.name}
                        />
                      </td>
                    );
                  })}
                  <td className={`${td} text-center tabular-nums`}>
                    <Badge tone={p.daysAttended === days.length ? "ok" : p.daysAttended > 0 ? "brand" : "neutral"} dot>
                      {p.daysAttended} / {days.length}
                    </Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      ) : (
        // Single day or chosen day view
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>
                <input
                  type="checkbox"
                  checked={allSelected}
                  ref={(input) => {
                    if (input) input.indeterminate = someSelected;
                  }}
                  onChange={(e) => handleSelectAll(e.target.checked)}
                  aria-label="Select all participants"
                  className="size-4 cursor-pointer rounded border-line"
                />
              </th>
              <th className={th}>Name</th>
              <th className={th}>Email</th>
              <th className={th}>Organization</th>
              <th className={th}>Status</th>
              <th className={th}>Checked in</th>
              <th className={th}>
                <span className="sr-only">Correction</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((p) => {
              const selected = selectedIds.has(p.participantId);
              return (
                <tr
                  key={p.participantId}
                  className={`transition-colors duration-150 ${selected ? "bg-brand-soft/40" : "hover:bg-brand-soft/20"}`}
                >
                  <td className={td}>
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={(e) => handleSelectOne(p.participantId, e.target.checked)}
                      aria-label={`Select ${p.name}`}
                      className="size-4 cursor-pointer rounded border-line accent-brand"
                    />
                  </td>
                  <td className={`${td} font-medium text-ink`}>{p.name}</td>
                  <td className={`${td} text-muted`}>{p.email}</td>
                  <td className={`${td} text-muted`}>{p.organization ?? "—"}</td>
                  <td className={td}>
                    <Badge tone={p.status === "PRESENT" ? "ok" : "neutral"} dot>{p.status === "PRESENT" ? "Present" : "Absent"}</Badge>
                  </td>
                  <td className={`${td} tabular-nums text-muted`}>{p.checkedInAt ? formatDateTime(p.checkedInAt) : "—"}</td>
                  <td className={`${td} text-right`}>
                    <ManualToggle eventId={eventId} participantId={p.participantId} present={p.status === "PRESENT"} dayId={chosenDayId ?? undefined} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      )}
    </>
  );
}
