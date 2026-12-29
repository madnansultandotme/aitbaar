"use client";

import { useState } from "react";
import { Badge, TableWrap, td, th } from "@/components/ui";
import { BulkParticipantControls } from "./bulk-participant-controls";
import { DecisionButtons, GuestDetailButton } from "@/features/registration/guest-actions";
import { RemoveParticipantButton } from "./remove-participant-button";
import { STATUS_TONE, statusText } from "@/lib/registration/state";
import type { RegistrationStatus, NotGoingReason } from "@/generated/prisma/client";

interface ParticipantsTableProps {
  eventId: string;
  items: Array<{
    id: string;
    registrationId: string;
    name: string;
    organization: string | null;
    phone: string | null;
    role: string | null;
    status: RegistrationStatus;
    notGoingReason: NotGoingReason | null;
    source: string;
    createdAt: Date;
    answers: any[];
    participant: { email: string };
    ticketType: { name: string };
    daysAttended: number;
    present: boolean;
    certificates: number;
  }>;
  multi: boolean;
  totalDays: number;
  multipleTickets: boolean;
  questionIds: string[];
}

export function ParticipantsTable({ 
  eventId, 
  items, 
  multi, 
  totalDays, 
  multipleTickets,
  questionIds 
}: ParticipantsTableProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(items.map((p) => p.id)));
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

  const allSelected = items.length > 0 && items.every((p) => selectedIds.has(p.id));
  const someSelected = items.some((p) => selectedIds.has(p.id)) && !allSelected;

  return (
    <>
      <BulkParticipantControls
        eventId={eventId}
        selectedIds={Array.from(selectedIds)}
        onClearSelection={() => setSelectedIds(new Set())}
      />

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
            <th className={th}>Status</th>
            {multipleTickets && <th className={th}>Ticket</th>}
            <th className={th}>Attendance</th>
            <th className={th}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((r) => {
            const selected = selectedIds.has(r.id);
            const pct = totalDays > 0 ? Math.min(100, Math.round((r.daysAttended / totalDays) * 100)) : 0;
            return (
              <tr
                key={r.id}
                className={`transition-colors duration-150 ${selected ? "bg-brand-soft/40" : "hover:bg-brand-soft/20"}`}
              >
                <td className={td}>
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={(e) => handleSelectOne(r.id, e.target.checked)}
                    aria-label={`Select ${r.name}`}
                    className="size-4 cursor-pointer rounded border-line accent-brand"
                  />
                </td>
                <td className={`${td} font-medium text-ink`}>
                  {r.name}
                  {r.organization && <span className="block text-xs font-normal text-muted">{r.organization}</span>}
                </td>
                <td className={`${td} text-muted`}>{r.participant.email}</td>
                <td className={td}>
                  <span className="flex flex-wrap gap-1.5">
                    <Badge tone={STATUS_TONE[r.status]} dot>{statusText(r.status, r.notGoingReason)}</Badge>
                    {r.source === "FORM" && <Badge>Form</Badge>}
                  </span>
                </td>
                {multipleTickets && <td className={`${td} text-ink/90`}>{r.ticketType.name}</td>}
                <td className={td}>
                  {r.status !== "GOING" ? (
                    <span className="text-muted">—</span>
                  ) : multi ? (
                    <div className="min-w-28 space-y-1">
                      <Badge tone={r.daysAttended === totalDays ? "ok" : r.daysAttended > 0 ? "brand" : "neutral"} dot>
                        {r.daysAttended} of {totalDays} days
                      </Badge>
                      <div className="h-1 w-24 overflow-hidden rounded-full bg-surface" aria-hidden>
                        <div
                          className="h-full origin-left rounded-full bg-brand transition-transform duration-200"
                          style={{ transform: `scaleX(${pct / 100})` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <Badge tone={r.present ? "ok" : "neutral"} dot>{r.present ? "Present" : "Absent"}</Badge>
                  )}
                </td>
                <td className={`${td} text-right`}>
                  <div className="flex flex-wrap items-center justify-end gap-1">
                    <DecisionButtons eventId={eventId} guest={{ id: r.id, status: r.status, name: r.name }} />
                    <GuestDetailButton
                      eventId={eventId}
                      guest={{
                        id: r.id,
                        registrationId: r.registrationId,
                        status: r.status,
                        notGoingReason: r.notGoingReason,
                        source: r.source as "IMPORT" | "FORM",
                        createdAt: r.createdAt,
                        ticketName: multipleTickets ? r.ticketType.name : null,
                        name: r.name,
                        email: r.participant.email,
                        phone: r.phone,
                        organization: r.organization,
                        role: r.role,
                        answers: r.answers || [],
                        currentQuestionIds: questionIds,
                        daysAttended: r.daysAttended,
                        totalDays,
                        certificates: r.certificates || 0,
                      }}
                    />
                    <RemoveParticipantButton eventId={eventId} registrationId={r.id} participantName={r.name} />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </TableWrap>
    </>
  );
}
