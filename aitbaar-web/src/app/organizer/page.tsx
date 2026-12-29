import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  FileBadge2,
  Globe,
  ImageIcon,
  ListChecks,
  Plus,
  QrCode,
  Radio,
  Upload,
} from "lucide-react";
import { requirePageOrganizer } from "@/lib/auth/authorization";
import { db } from "@/lib/db/client";
import { getDashboardSummary } from "@/server/services/event.service";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";
import { getOrganizerReputation } from "@/server/services/reputation.service";
import { AchievementJourney, AchievementList } from "@/features/reputation/achievement-badge";
import { organizerUrl } from "@/lib/qr";
import { Badge, ButtonLink, Card, cx, Input, ProgressBar, textLinkClass } from "@/components/ui";
import { EmptyStateIllustration } from "@/components/visual";
import { CopyButton } from "@/components/client";
import { EventStatusBadge } from "@/features/events/status-badge";
import type { EventStatus } from "@/generated/prisma/client";

export const metadata = { title: "Workspace" };

function eventPrimaryAction(e: {
  id: string;
  status: EventStatus;
  attendanceStatus: "OPEN" | "CLOSED";
  present: number;
  _count: { registrations: number; certificates: number };
}) {
  if (e.attendanceStatus === "OPEN" || e.status === "ATTENDANCE_OPEN") {
    return { label: "Manage attendance", href: `/organizer/events/${e.id}/attendance` };
  }
  if (e.status === "DRAFT") {
    return { label: "Continue setup", href: `/organizer/events/${e.id}` };
  }
  if (e.status === "COMPLETED") {
    return { label: "View results", href: `/organizer/events/${e.id}` };
  }
  if (e._count.registrations > 0) {
    return { label: "View attendees", href: `/organizer/events/${e.id}/participants` };
  }
  return { label: "Open event", href: `/organizer/events/${e.id}` };
}

function computeNextMilestone(metrics: {
  qualifyingEvents: number;
  uniqueParticipants: number;
  score: number;
}) {
  if (metrics.qualifyingEvents < 1) {
    return { name: "First Gathering", current: metrics.qualifyingEvents, target: 1, unit: "completed public event" };
  }
  if (metrics.qualifyingEvents < 3) {
    return { name: "Community Spark", current: metrics.qualifyingEvents, target: 3, unit: "completed public events" };
  }
  if (metrics.qualifyingEvents < 5) {
    return { name: "Gathering Maker", current: metrics.qualifyingEvents, target: 5, unit: "completed public events" };
  }
  if (metrics.uniqueParticipants < 100) {
    return { name: "Community Builder", current: metrics.uniqueParticipants, target: 100, unit: "unique attendees" };
  }
  if (metrics.uniqueParticipants < 500) {
    return { name: "Crowd Mover", current: metrics.uniqueParticipants, target: 500, unit: "unique attendees" };
  }
  if (metrics.uniqueParticipants < 1000) {
    return { name: "Impact Maker", current: metrics.uniqueParticipants, target: 1000, unit: "unique attendees" };
  }
  if (metrics.score < 1000) {
    return { name: "Impact Architect", current: metrics.score, target: 1000, unit: "impact points" };
  }
  if (metrics.score < 2000) {
    return { name: "Community Vanguard", current: metrics.score, target: 2000, unit: "impact points" };
  }
  return null;
}

export default async function OrganizerDashboard() {
  const user = await requirePageOrganizer();
  const scope = user.role === "ADMIN" ? {} : { createdById: user.id };
  const [profile, s, reputation, pendingGroups] = await Promise.all([
    ensureOrganizerProfile(user),
    getDashboardSummary(user),
    getOrganizerReputation(user.id),
    db.registration.groupBy({
      by: ["eventId"],
      where: { event: scope, status: "PENDING" },
      _count: { id: true },
    }),
  ]);

  const pendingEventIds = pendingGroups.map((g) => g.eventId);
  const pendingEvents = pendingEventIds.length
    ? await db.event.findMany({
        where: { id: { in: pendingEventIds } },
        select: { id: true, name: true },
      })
    : [];
  const pendingEventMap = new Map(pendingEvents.map((e) => [e.id, e.name]));
  const totalPending = pendingGroups.reduce((acc, g) => acc + g._count.id, 0);
  const topPending = [...pendingGroups].sort((a, b) => b._count.id - a._count.id)[0] ?? null;

  const publicUrl = organizerUrl(profile.slug);
  const overallRate = s.participants > 0 ? Math.round((s.attendance / s.participants) * 100) : null;
  const draftEvent = s.recent.find((e) => e.status === "DRAFT") ?? null;
  const recentlyCompleted = s.recent.find((e) => e.status === "COMPLETED") ?? null;
  const nextUpcoming = s.recent.find((e) => e.status === "PUBLISHED" || e.status === "ONGOING") ?? null;

  const steps = [
    { done: s.events > 0, icon: CalendarDays, title: "Create an event", text: "Name, date and location.", href: "/organizer/events/new", cta: "New event" },
    { done: s.participants > 0, icon: Upload, title: "Add participants", text: "Import a CSV or open registration.", href: "/organizer/events", cta: "Open events" },
    { done: s.templates > 0, icon: ImageIcon, title: "Design a certificate", text: "Upload a background and place the name.", href: "/organizer/templates/new", cta: "New template" },
    { done: s.attendance > 0, icon: QrCode, title: "Record attendance", text: "Share the check-in link or QR code.", href: "/organizer/events", cta: "Open events" },
    { done: s.certificates > 0, icon: FileBadge2, title: "Issue certificates", text: "Eligible attendees generate their own.", href: "/organizer/certificates", cta: "Certificates" },
  ];
  const completedSteps = steps.filter((x) => x.done).length;
  const firstIncompleteStep = steps.find((x) => !x.done) ?? null;

  // Determine ONE honest "Next best action" strictly from real workspace state
  const nextAction =
    s.live.length > 0
      ? {
          eyebrow: "Happening right now",
          title: `${s.live[0].name} check-in is open`,
          detail: `${s.live[0].present} of ${s.live[0]._count.registrations} confirmed guests checked in.`,
          cta: "Manage attendance",
          href: `/organizer/events/${s.live[0].id}/attendance`,
        }
      : topPending
        ? {
            eyebrow: "Needs your review",
            title: `${totalPending} registration${totalPending === 1 ? "" : "s"} waiting for approval`,
            detail: pendingEventMap.get(topPending.eventId)
              ? `Most pending requests are for ${pendingEventMap.get(topPending.eventId)}.`
              : "Review pending requests so guests can confirm their spots.",
            cta: "Review pending",
            href: `/organizer/events/${topPending.eventId}/participants?tab=pending`,
          }
        : draftEvent
          ? {
              eyebrow: "Continue where you left off",
              title: `${draftEvent.name} is still a draft`,
              detail: "Finish details, registration, and publish when you are ready for guests.",
              cta: "Continue setup",
              href: `/organizer/events/${draftEvent.id}`,
            }
          : firstIncompleteStep
            ? {
                eyebrow: "Next step",
                title: firstIncompleteStep.title,
                detail: firstIncompleteStep.text,
                cta: firstIncompleteStep.cta,
                href: firstIncompleteStep.href,
              }
            : null;

  // Real organizer impact score breakdown matching organizerImpactScore() in src/lib/reputation/scoring.ts
  const scoreBreakdown = reputation
    ? {
        participantsPts: Math.min(reputation.metrics.uniqueParticipants, 1_000) * 2,
        repeatPts: Math.min(reputation.metrics.repeatParticipants, 100) * 5,
        eventsPts: Math.min(reputation.metrics.qualifyingEvents, 10) * 5,
        qualityPts:
          reputation.metrics.eligibleRegistrations > 0
            ? Math.round(reputation.metrics.attendanceRate * 100)
            : 0,
      }
    : null;
  const nextMilestone = reputation ? computeNextMilestone(reputation.metrics) : null;

  return (
    <div className="space-y-10">
      {/* Calm editorial workspace header — single primary action */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div className="min-w-0">
          <p className="mb-1 text-xs font-semibold tracking-[0.12em] text-brand uppercase">
            Organizer workspace
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Good to see you, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-1 max-w-xl text-sm text-muted">
            Focus on what needs attention now, guide events from draft to certificates, and track your community impact.
          </p>
        </div>
        <ButtonLink href="/organizer/events/new" variant={nextAction ? "secondary" : "primary"}>
          <Plus className="size-4" aria-hidden /> New event
        </ButtonLink>
      </header>

      {/* NOW — Live attention & single Next Best Action */}
      {(s.live.length > 0 || nextAction || totalPending > 0 || nextUpcoming || recentlyCompleted) && (
        <section aria-labelledby="now-heading" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 id="now-heading" className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">
              Now
            </h2>
            {s.live.length > 0 && <Badge tone="ok" pulse>{s.live.length} live</Badge>}
          </div>

          {nextAction && (
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-brand-border bg-brand-soft/40 p-5 sm:flex-row sm:items-center sm:p-6">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-brand uppercase">
                  {nextAction.eyebrow}
                </p>
                <p className="mt-1 text-lg font-bold tracking-tight text-ink">
                  {nextAction.title}
                </p>
                <p className="mt-0.5 text-sm text-muted">{nextAction.detail}</p>
              </div>
              <ButtonLink href={nextAction.href} className="shrink-0">
                {nextAction.cta} <ArrowRight className="size-4" aria-hidden />
              </ButtonLink>
            </div>
          )}

          {/* Contextual workspace signals (exclude the event already promoted in nextAction above) */}
          {(() => {
            const extraLive = nextAction && s.live.length > 0 ? s.live.slice(1) : s.live;
            const showPendingTile = Boolean(topPending && s.live.length === 0 && !nextAction?.href.includes("tab=pending"));
            const showUpcomingTile = Boolean(nextUpcoming && nextUpcoming.id !== s.live[0]?.id);
            const showCompletedTile = Boolean(recentlyCompleted && recentlyCompleted.id !== nextUpcoming?.id && recentlyCompleted.id !== s.live[0]?.id);
            if (extraLive.length === 0 && !showPendingTile && !showUpcomingTile && !showCompletedTile) {
              return null;
            }
            return (
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {extraLive.map((e) => {
                  const pct = e._count.registrations > 0 ? Math.round((e.present / e._count.registrations) * 100) : 0;
                  return (
                    <div
                      key={e.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-emerald-200 bg-ok-soft/25 p-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ok">
                            <Radio className="size-3.5" aria-hidden /> Live check-in
                          </span>
                          <span className="tabular-nums text-xs font-semibold text-ok">{pct}%</span>
                        </div>
                        <Link href={`/organizer/events/${e.id}`} className="mt-1.5 block truncate text-sm font-bold text-ink underline decoration-line underline-offset-4 transition-colors hover:text-brand hover:decoration-brand">
                          {e.name}
                        </Link>
                        <p className="mt-0.5 text-xs text-muted">
                          {e.present} of {e._count.registrations} checked in
                          {e._count.days > 1 && e.days.length > 0 ? ` · day ${e.days.map((d) => d.dayNumber).join(", ")}` : ""}
                        </p>
                        {e._count.registrations > 0 && (
                          <div className="mt-2.5">
                            <ProgressBar value={e.present} max={e._count.registrations} label={`${e.name} attendance`} />
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 pt-1 text-xs font-semibold">
                        <Link href={`/organizer/events/${e.id}/attendance`} className={textLinkClass}>
                          Manage attendance
                        </Link>
                        <span className="text-line">·</span>
                        <Link href={`/organizer/events/${e.id}/checkin`} className="font-semibold text-ink/80 underline decoration-line underline-offset-4 transition-colors hover:text-brand hover:decoration-brand">
                          Show QR
                        </Link>
                      </div>
                    </div>
                  );
                })}

                {showPendingTile && topPending && (
                  <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-warn-soft/30 p-4">
                    <div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-warn">
                        <Clock className="size-3.5" aria-hidden /> Needs attention
                      </span>
                      <p className="mt-1.5 text-sm font-bold text-ink">
                        {totalPending} pending registration{totalPending === 1 ? "" : "s"}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        Across {pendingGroups.length} event{pendingGroups.length === 1 ? "" : "s"}.
                      </p>
                    </div>
                    <Link
                      href={`/organizer/events/${topPending.eventId}/participants?tab=pending`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-warn underline decoration-warn/35 underline-offset-4 transition-colors hover:decoration-warn"
                    >
                      Review queue <ArrowRight className="size-3.5" aria-hidden />
                    </Link>
                  </div>
                )}

                {showUpcomingTile && nextUpcoming && (
                  <div className="flex flex-col justify-between gap-3 rounded-xl border border-line bg-white p-4">
                    <div>
                      <span className="text-xs font-semibold text-brand">Active / Upcoming</span>
                      <Link href={`/organizer/events/${nextUpcoming.id}`} className="mt-1.5 block truncate text-sm font-bold text-ink underline decoration-line underline-offset-4 transition-colors hover:text-brand hover:decoration-brand">
                        {nextUpcoming.name}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted">
                        {new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(nextUpcoming.date)}
                        {" · "}
                        {nextUpcoming._count.registrations} registered
                      </p>
                    </div>
                    <Link
                      href={`/organizer/events/${nextUpcoming.id}/participants`}
                      className={cx("inline-flex items-center gap-1 text-xs", textLinkClass)}
                    >
                      View attendees <ArrowRight className="size-3.5" aria-hidden />
                    </Link>
                  </div>
                )}

                {showCompletedTile && recentlyCompleted && (
                  <div className="flex flex-col justify-between gap-3 rounded-xl border border-line bg-white p-4">
                    <div>
                      <span className="text-xs font-semibold text-muted">Recently completed</span>
                      <Link href={`/organizer/events/${recentlyCompleted.id}`} className="mt-1.5 block truncate text-sm font-bold text-ink underline decoration-line underline-offset-4 transition-colors hover:text-brand hover:decoration-brand">
                        {recentlyCompleted.name}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted tabular-nums">
                        {recentlyCompleted.present} attended · {recentlyCompleted._count.certificates} certificate{recentlyCompleted._count.certificates === 1 ? "" : "s"}
                      </p>
                    </div>
                    <Link
                      href={`/organizer/events/${recentlyCompleted.id}/certificate`}
                      className={cx("inline-flex items-center gap-1 text-xs", textLinkClass)}
                    >
                      Review certificates <ArrowRight className="size-3.5" aria-hidden />
                    </Link>
                  </div>
                )}
              </div>
            );
          })()}

        </section>
      )}

      {/* OVERVIEW — Calm inline metric strip (zero card sprawl) */}
      <section aria-labelledby="overview-heading">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 id="overview-heading" className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">
            Overview
          </h2>
          <Link href="/organizer/events" className={cx("text-xs", textLinkClass)}>
            Explore all events
          </Link>
        </div>
        <div className="grid grid-cols-2 divide-y divide-line overflow-hidden rounded-xl border border-line bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <Link href="/organizer/events" className="group block px-5 py-4 transition-colors hover:bg-brand-soft/30 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted">Events</p>
              <ChevronRight className="size-3.5 text-brand/60 transition-colors group-hover:text-brand" aria-hidden />
            </div>
            <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-ink group-hover:text-brand">
              {s.events.toLocaleString()}
            </p>
            <p className="mt-0.5 text-xs text-muted">{s.live.length > 0 ? `${s.live.length} live now` : "Total created"}</p>
          </Link>
          <Link href="/organizer/events" className="group block px-5 py-4 transition-colors hover:bg-brand-soft/30 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted">Registered</p>
              <ChevronRight className="size-3.5 text-brand/60 transition-colors group-hover:text-brand" aria-hidden />
            </div>
            <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-ink group-hover:text-brand">
              {s.participants.toLocaleString()}
            </p>
            <p className="mt-0.5 text-xs text-muted">Confirmed going</p>
          </Link>
          <Link href="/organizer/events" className="group block px-5 py-4 transition-colors hover:bg-brand-soft/30 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted">Attended</p>
              <ChevronRight className="size-3.5 text-brand/60 transition-colors group-hover:text-brand" aria-hidden />
            </div>
            <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-ink group-hover:text-brand">
              {s.attendance.toLocaleString()}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {overallRate !== null ? `${overallRate}% overall turnout` : "Checked in"}
            </p>
          </Link>
          <Link href="/organizer/certificates" className="group block px-5 py-4 transition-colors hover:bg-brand-soft/30 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted">Certificates</p>
              <ChevronRight className="size-3.5 text-brand/60 transition-colors group-hover:text-brand" aria-hidden />
            </div>
            <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-ink group-hover:text-brand">
              {s.certificates.toLocaleString()}
            </p>
            <p className="mt-0.5 text-xs text-muted">Issued &amp; verifiable</p>
          </Link>
        </div>
      </section>

      {/* RECENT EVENTS — Decision-oriented compact list, one contextual action per row */}
      <section aria-labelledby="recent-heading">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="recent-heading" className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">
            Recent events
          </h2>
          {s.recent.length > 0 && (
            <Link
              href="/organizer/events"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand underline decoration-brand/35 underline-offset-4 transition-colors hover:decoration-brand"
            >
              See all <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          )}
        </div>

        {s.recent.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-white px-6 py-12 text-center">
            <EmptyStateIllustration variant="events" />
            <p className="mt-4 text-base font-semibold text-ink">Your event space is quiet.</p>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
              Create your first gathering to open registration, check guests in, and issue verifiable certificates.
            </p>
            <div className="mt-5 flex justify-center">
              <ButtonLink href="/organizer/events/new">Create your first event</ButtonLink>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
            {s.recent.map((e) => {
              const pct = e._count.registrations > 0 ? Math.round((e.present / e._count.registrations) * 100) : 0;
              const cta = eventPrimaryAction(e);
              return (
                <li
                  key={e.id}
                  className="group flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-brand-soft/15 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/organizer/events/${e.id}`}
                        className="truncate text-sm font-bold text-ink underline decoration-line underline-offset-4 transition-colors group-hover:text-brand hover:decoration-brand sm:text-base"
                      >
                        {e.name}
                      </Link>
                      <EventStatusBadge status={e.status} />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                      <span className="tabular-nums">{e._count.registrations} registered</span>
                      <span className="tabular-nums">
                        {e.present} present{e._count.registrations > 0 ? ` (${pct}%)` : ""}
                      </span>
                      <span className="tabular-nums">
                        {e._count.certificates} certificate{e._count.certificates === 1 ? "" : "s"}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3 sm:gap-4">
                    {e._count.registrations > 0 && (
                      <div className="hidden w-24 lg:block">
                        <ProgressBar value={e.present} max={e._count.registrations} label={`${e.name} attendance`} />
                      </div>
                    )}
                    <ButtonLink variant="secondary" href={cta.href} className="min-h-9 px-3 text-xs">
                      {cta.label}
                    </ButtonLink>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Progressive onboarding checklist (compact disclosure once started) */}
      {completedSteps < steps.length && (
        <section aria-labelledby="start-heading">
          <details open={completedSteps < 2} className="group rounded-xl border border-line bg-white">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3.5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand">
              <div className="flex min-w-0 items-center gap-3">
                <ListChecks className="size-4 shrink-0 text-brand" aria-hidden />
                <span id="start-heading" className="text-sm font-bold text-ink">
                  Setup guide
                </span>
                <span className="text-xs font-semibold tabular-nums text-brand">
                  {completedSteps} of {steps.length} complete
                </span>
              </div>
              <ChevronDown className="size-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden />
            </summary>
            <div className="border-t border-line px-5 py-4">
              <div className="mb-4">
                <ProgressBar value={completedSteps} max={steps.length} label="Setup progress" />
              </div>
              <ol className="divide-y divide-line/70">
                {steps.map((step) => (
                  <li key={step.title} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="flex items-center gap-3">
                      <span
                        className={`grid size-7 shrink-0 place-items-center rounded-full ${
                          step.done ? "bg-ok text-white" : "bg-surface text-muted"
                        }`}
                      >
                        {step.done ? <Check className="size-3.5" aria-hidden /> : <step.icon className="size-3.5" aria-hidden />}
                      </span>
                      <div>
                        <p className={`font-medium ${step.done ? "text-muted line-through" : "text-ink"}`}>{step.title}</p>
                        {!step.done && <p className="text-xs text-muted">{step.text}</p>}
                      </div>
                    </div>
                    {!step.done && (
                      <Link href={step.href} className="inline-flex items-center gap-1 text-xs font-semibold text-brand underline decoration-brand/35 underline-offset-4 transition-colors hover:decoration-brand">
                        {step.cta} <ArrowUpRight className="size-3.5" aria-hidden />
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          </details>
        </section>
      )}

      {/* Community impact — credible score, breakdown & milestone progression */}
      <section aria-labelledby="reputation-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="reputation-heading" className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">
            Community impact
          </h2>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <Link href="/leaderboard?tab=organizers" className={textLinkClass}>
              Organizer leaderboard
            </Link>
            <Link href={`/o/${profile.slug}`} className="inline-flex items-center gap-1 font-semibold text-ink/80 underline decoration-line underline-offset-4 transition-colors hover:text-brand hover:decoration-brand">
              Public profile <ExternalLink className="size-3" aria-hidden />
            </Link>
          </div>
        </div>

        <Card className="p-5 sm:p-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="lg:max-w-xs">
              <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                <BarChart3 className="size-4 text-brand" aria-hidden /> Impact score
              </p>
              <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums text-ink">
                {reputation?.metrics.score.toLocaleString() ?? "0"}
              </p>
              <p className="mt-1.5 text-xs leading-5 text-muted">
                Earned from verified attendance at completed public events.
              </p>
              <details className="group mt-3 text-xs">
                <summary className="inline-flex cursor-pointer list-none items-center gap-1 font-semibold text-brand underline decoration-brand/35 underline-offset-4 transition-colors hover:decoration-brand">
                  How points are calculated
                  <ChevronDown className="size-3.5 transition-transform duration-150 group-open:rotate-180" aria-hidden />
                </summary>
                <p className="mt-1.5 leading-5 text-muted">
                  2 pts per unique attendee (max 2,000), 5 pts per returning attendee (max 500), 5 pts per completed public event (max 50), plus up to 100 pts for verified attendance rate.
                </p>
              </details>
            </div>

            {scoreBreakdown && reputation && (
              <div className="flex-1 space-y-3">
                {[
                  { label: "Unique reach", pts: scoreBreakdown.participantsPts, max: 2000, detail: `${reputation.metrics.uniqueParticipants} unique attendee${reputation.metrics.uniqueParticipants === 1 ? "" : "s"}` },
                  { label: "Returning guests", pts: scoreBreakdown.repeatPts, max: 500, detail: `${reputation.metrics.repeatParticipants} returned` },
                  { label: "Completed events", pts: scoreBreakdown.eventsPts, max: 50, detail: `${reputation.metrics.qualifyingEvents} qualifying` },
                  { label: "Attendance bonus", pts: scoreBreakdown.qualityPts, max: 100, detail: reputation.metrics.eligibleRegistrations > 0 ? `${Math.round(reputation.metrics.attendanceRate * 100)}% verified rate` : "Set after completion" },
                ].map((bar) => (
                  <div key={bar.label} className="space-y-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-ink">{bar.label}</span>
                      <span className="tabular-nums text-muted">
                        <strong className="font-semibold text-ink">{bar.pts}</strong> / {bar.max} pts · {bar.detail}
                      </span>
                    </div>
                    <ProgressBar value={bar.pts} max={bar.max} label={`${bar.label} impact points`} />
                  </div>
                ))}
              </div>
            )}
          </div>

          {nextMilestone && (
            <div className="mt-5 rounded-xl border border-line/80 bg-surface/50 p-4">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-ink">
                  Next milestone: <span className="text-brand">{nextMilestone.name}</span>
                </span>
                <span className="tabular-nums font-semibold text-muted">
                  {nextMilestone.current} / {nextMilestone.target} ·{" "}
                  <span className="text-ink">
                    {Math.max(0, nextMilestone.target - nextMilestone.current)} more {nextMilestone.unit}
                  </span>
                </span>
              </div>
              <ProgressBar value={nextMilestone.current} max={nextMilestone.target} label={`Progress to ${nextMilestone.name}`} />
            </div>
          )}

          {reputation && (
            <div className="mt-5 space-y-3 border-t border-line pt-4">
              <p className="text-xs font-semibold text-muted">Recognition</p>
              <AchievementList
                achievements={reputation.achievements}
                emptyText="Complete a public event with verified attendance to earn your first organizer recognition."
              />

              <details className="group rounded-lg border border-line bg-surface/40">
                <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand">
                  <span>View all organizer milestones</span>
                  <ChevronDown className="size-3.5 text-muted transition-transform duration-150 group-open:rotate-180" aria-hidden />
                </summary>
                <div className="border-t border-line bg-white p-4">
                  <AchievementJourney scope="ORGANIZER" earned={reputation.achievements} />
                </div>
              </details>
            </div>
          )}
        </Card>
      </section>

      {/* Quiet public organizer link strip */}
      <div className="flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5 text-sm">
          <Globe className="size-4 shrink-0 text-brand" aria-hidden />
          <span className="font-semibold text-ink">Public organizer page</span>
          <span className="hidden text-xs text-muted sm:inline">Lists your published events.</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:min-w-96">
          <div className="min-w-48 flex-1">
            <Input readOnly value={publicUrl} aria-label="Your public page URL" className="font-mono text-xs" />
          </div>
          <CopyButton value={publicUrl} label="Copy" />
          <ButtonLink variant="secondary" href="/organizer/profile" className="min-h-11 px-3 text-xs">
            Edit
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
