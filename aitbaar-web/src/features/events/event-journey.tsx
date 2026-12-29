"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Info } from "lucide-react";
import type { EventStatus } from "@/generated/prisma/client";

type StageState = "done" | "current" | "upcoming";

interface JourneyStage {
  key: string;
  label: string;
  hint: string;
  href: string;
  cta: string;
  why: string;
  state: StageState;
}

export function EventJourney({
  eventId,
  status,
  attendanceStatus,
  registered,
  present,
  eligible,
  certificates,
}: {
  eventId: string;
  status: EventStatus;
  attendanceStatus: "OPEN" | "CLOSED";
  registered: number;
  present: number;
  eligible: number;
  certificates: number;
}) {
  const basePath = `/organizer/events/${eventId}`;
  const isDraft = status === "DRAFT";
  const isPublished = status !== "DRAFT" && status !== "CANCELLED";
  const isLive = attendanceStatus === "OPEN" || status === "ONGOING" || status === "ATTENDANCE_OPEN";
  const isCompleted = status === "COMPLETED";
  const isCancelled = status === "CANCELLED";

  const stages: JourneyStage[] = [
    {
      key: "plan",
      label: "Plan",
      hint: "Details",
      href: `${basePath}/settings`,
      cta: "Edit event details",
      state: isDraft ? "current" : "done",
      why: isDraft
        ? "Add your event date, location, and description before publishing."
        : "Core details are saved. You can update them anytime in Settings.",
    },
    {
      key: "publish",
      label: "Publish",
      hint: isCancelled ? "Cancelled" : isPublished ? "Live" : "Draft",
      href: `${basePath}/settings`,
      cta: isPublished ? "View settings" : "Review workflow",
      state: isPublished ? "done" : "upcoming",
      why: isCancelled
        ? "This event is cancelled and closed to attendees."
        : isPublished
          ? "Your public event page is live and visible to attendees."
          : "Publish from Workflow status below to make the event page public and unlock check-in.",
    },
    {
      key: "registration",
      label: "Registration",
      hint: `${registered} going`,
      href: `${basePath}/registration`,
      cta: "Manage registration",
      state:
        isCompleted || isLive || present > 0
          ? "done"
          : isPublished
            ? "current"
            : "upcoming",
      why: isPublished
        ? `${registered} confirmed guest${registered === 1 ? "" : "s"}. Adjust tickets, capacity, or form questions in Registration.`
        : "Registration opens to the public once the event is published. You can still configure tickets or import CSV guests now.",
    },
    {
      key: "attendance",
      label: "Attendance",
      hint: `${present} present`,
      href: `${basePath}/attendance`,
      cta: isLive ? "Manage check-in" : "Open attendance",
      state: isCompleted
        ? "done"
        : isLive || status === "ATTENDANCE_CLOSED"
          ? "current"
          : "upcoming",
      why: isLive
        ? `Check-in is open right now (${present} of ${registered} confirmed guests marked present).`
        : isCompleted
          ? `Final attendance recorded: ${present} attendee${present === 1 ? "" : "s"} checked in.`
          : isPublished
            ? "Open check-in when your event starts so attendees can verify their presence."
            : "Publish the event first before check-in can be opened.",
    },
    {
      key: "certificates",
      label: "Certificates",
      hint: certificates > 0 ? `${certificates} issued` : eligible > 0 ? `${eligible} eligible` : "Setup",
      href: `${basePath}/certificate`,
      cta: "Manage certificates",
      state:
        certificates > 0 && isCompleted
          ? "done"
          : (isCompleted || eligible > 0) && certificates === 0
            ? "current"
            : certificates > 0
              ? "done"
              : "upcoming",
      why:
        eligible > 0
          ? `${eligible} attendee${eligible === 1 ? "" : "s"} meet the requirements (${certificates} generated). Participants claim their own at /certificates.`
          : present > 0
            ? "Enable certificates and assign a template so verified attendees become eligible."
            : "Participants become eligible for certificates only after registration and confirmed attendance.",
    },
    {
      key: "impact",
      label: "Impact",
      hint: isCompleted ? "Recorded" : "After event",
      href: "/organizer",
      cta: "View workspace impact",
      state: isCompleted && certificates > 0 ? "current" : "upcoming",
      why: isCompleted
        ? "Completed public events with verified attendance contribute to your organizer impact score and milestones."
        : "Your event contributes to organizer impact metrics once it is marked Completed with verified attendance.",
    },
  ];

  const defaultSelected = stages.find((s) => s.state === "current")?.key ?? stages[0].key;
  const [selectedKey, setSelectedKey] = useState<string>(defaultSelected);
  const activeStage = stages.find((s) => s.key === selectedKey) ?? stages[0];

  return (
    <div className="space-y-2.5">
      <nav aria-label="Event journey" className="overflow-x-auto pb-0.5">
        <ol className="flex min-w-max items-stretch gap-1 rounded-xl border border-line bg-white p-1.5 sm:grid sm:min-w-0 sm:grid-cols-3 lg:grid-cols-6">
          {stages.map((stage) => {
            const isDone = stage.state === "done";
            const isCurrent = stage.state === "current";
            const isSelected = stage.key === activeStage.key;
            return (
              <li key={stage.key} className="flex min-w-[7rem] sm:min-w-0">
                <button
                  type="button"
                  onClick={() => setSelectedKey(stage.key)}
                  aria-pressed={isSelected}
                  aria-current={isCurrent ? "step" : undefined}
                  className={`flex flex-1 items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand ${
                    isSelected && isCurrent
                      ? "bg-brand-soft text-brand ring-1 ring-inset ring-brand/30"
                      : isSelected
                        ? "bg-surface text-ink ring-1 ring-inset ring-line"
                        : isCurrent
                          ? "bg-brand-soft/45 text-brand hover:bg-brand-soft/80"
                          : isDone
                            ? "text-ink hover:bg-surface"
                            : "text-muted hover:bg-surface hover:text-ink"
                  }`}
                >
                  <span
                    className={`grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-bold transition-colors ${
                      isDone
                        ? "bg-brand text-white"
                        : isCurrent
                          ? "border-2 border-brand bg-white text-brand"
                          : "border border-line bg-surface text-muted"
                    }`}
                    aria-hidden
                  >
                    {isDone ? (
                      <Check className="size-3" strokeWidth={2.5} />
                    ) : isCurrent ? (
                      <span className="size-1.5 rounded-full bg-brand" />
                    ) : null}
                  </span>
                  <span className="min-w-0 leading-tight">
                    <span className={`block truncate text-xs font-semibold ${isCurrent || isSelected ? "text-brand" : ""}`}>
                      {stage.label}
                    </span>
                    <span className="block truncate text-[11px] tabular-nums text-muted">
                      {stage.hint}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Contextual stage explanation ("why") + direct action */}
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col justify-between gap-2 rounded-lg border border-line/80 bg-surface/60 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center"
      >
        <p className="flex min-w-0 items-start gap-2 text-muted sm:items-center">
          <Info className="mt-0.5 size-3.5 shrink-0 text-brand sm:mt-0" aria-hidden />
          <span>
            <strong className="font-semibold text-ink">{activeStage.label}:</strong>{" "}
            {activeStage.why}
          </span>
        </p>
        <Link
          href={activeStage.href}
          className="inline-flex shrink-0 items-center gap-1 self-start font-semibold text-brand underline decoration-brand/35 underline-offset-4 transition-colors hover:text-brand-hover hover:decoration-brand sm:self-center"
        >
          {activeStage.cta}
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
