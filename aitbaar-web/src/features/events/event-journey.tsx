import Link from "next/link";
import { Check } from "lucide-react";
import type { EventStatus } from "@/generated/prisma/client";

type StageState = "done" | "current" | "upcoming";

interface JourneyStage {
  key: string;
  label: string;
  hint: string;
  href: string;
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

  const stages: JourneyStage[] = [
    {
      key: "plan",
      label: "Plan",
      hint: "Details",
      href: `${basePath}/settings`,
      state: isDraft ? "current" : "done",
    },
    {
      key: "publish",
      label: "Publish",
      hint: isPublished ? "Live" : "Draft",
      href: basePath,
      state: isPublished ? "done" : "upcoming",
    },
    {
      key: "registration",
      label: "Registration",
      hint: `${registered} going`,
      href: `${basePath}/registration`,
      state:
        isCompleted || isLive || present > 0
          ? "done"
          : isPublished
            ? "current"
            : "upcoming",
    },
    {
      key: "attendance",
      label: "Attendance",
      hint: `${present} present`,
      href: `${basePath}/attendance`,
      state: isCompleted
        ? "done"
        : isLive || status === "ATTENDANCE_CLOSED"
          ? "current"
          : "upcoming",
    },
    {
      key: "certificates",
      label: "Certificates",
      hint: certificates > 0 ? `${certificates} issued` : eligible > 0 ? `${eligible} eligible` : "Setup",
      href: `${basePath}/certificate`,
      state:
        certificates > 0 && isCompleted
          ? "done"
          : (isCompleted || eligible > 0) && certificates === 0
            ? "current"
            : certificates > 0
              ? "done"
              : "upcoming",
    },
    {
      key: "impact",
      label: "Impact",
      hint: isCompleted ? "Summary" : "After event",
      href: basePath,
      state: isCompleted && certificates > 0 ? "current" : "upcoming",
    },
  ];

  return (
    <nav aria-label="Event journey" className="overflow-x-auto pb-1">
      <ol className="flex min-w-max items-stretch gap-1 rounded-xl border border-line bg-white p-1.5 sm:min-w-0 sm:grid sm:grid-cols-6">
        {stages.map((stage) => {
          const isDone = stage.state === "done";
          const isCurrent = stage.state === "current";
          return (
            <li key={stage.key} className="flex min-w-[7rem] sm:min-w-0">
              <Link
                href={stage.href}
                aria-current={isCurrent ? "step" : undefined}
                className={`group flex flex-1 items-center gap-2 rounded-lg px-2.5 py-2 transition-[background-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand ${
                  isCurrent
                    ? "bg-brand-soft text-brand"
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
                  <span className={`block truncate text-xs font-semibold ${isCurrent ? "text-brand" : ""}`}>
                    {stage.label}
                  </span>
                  <span className="block truncate text-[11px] tabular-nums text-muted">
                    {stage.hint}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
