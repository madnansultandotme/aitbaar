import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  ExternalLink,
  FileBadge2,
  Globe,
  ImageIcon,
  QrCode,
  Radio,
  Trophy,
  Upload,
  UserCheck,
  Users,
} from "lucide-react";
import { requirePageOrganizer } from "@/lib/auth/authorization";
import { getDashboardSummary } from "@/server/services/event.service";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";
import { getOrganizerReputation } from "@/server/services/reputation.service";
import { AchievementJourney, AchievementList } from "@/features/reputation/achievement-badge";
import { organizerUrl } from "@/lib/qr";
import { Badge, ButtonLink, Card, Input, PageHeader, ProgressBar, TableWrap, td, th } from "@/components/ui";
import { EmptyStateIllustration } from "@/components/visual";
import { CopyButton } from "@/components/client";
import { EventStatusBadge } from "@/features/events/status-badge";

export const metadata = { title: "Dashboard" };

function MetricLinkCard({
  href,
  label,
  value,
  hint,
  icon,
}: {
  href: string;
  label: string;
  value: number;
  hint: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group block rounded-xl border border-line bg-white p-4 transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold tracking-wider text-muted uppercase">{label}</p>
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand transition-colors group-hover:bg-brand group-hover:text-white [&>svg]:size-4">
          {icon}
        </span>
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-ink sm:text-3xl">
        {value.toLocaleString()}
      </p>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted">
        <span className="truncate">{hint}</span>
        <ArrowUpRight className="size-3.5 shrink-0 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand" aria-hidden />
      </div>
    </Link>
  );
}

export default async function OrganizerDashboard() {
  const user = await requirePageOrganizer();
  const profile = await ensureOrganizerProfile(user);
  const [s, reputation] = await Promise.all([
    getDashboardSummary(user),
    getOrganizerReputation(user.id),
  ]);
  const publicUrl = organizerUrl(profile.slug);
  const overallRate = s.participants > 0 ? Math.round((s.attendance / s.participants) * 100) : null;

  const steps = [
    { done: s.events > 0, icon: CalendarDays, title: "Create an event", text: "Name, date and location.", href: "/organizer/events/new", cta: "New event" },
    { done: s.participants > 0, icon: Upload, title: "Import registered participants", text: "Upload a CSV or enable registration.", href: "/organizer/events", cta: "Open events" },
    { done: s.templates > 0, icon: ImageIcon, title: "Design a certificate", text: "Upload a background and place the name.", href: "/organizer/templates/new", cta: "New template" },
    { done: s.attendance > 0, icon: QrCode, title: "Record attendance", text: "Share the check-in link or QR code.", href: "/organizer/events", cta: "Open events" },
    { done: s.certificates > 0, icon: FileBadge2, title: "Issue certificates", text: "Eligible attendees generate their own.", href: "/organizer/certificates", cta: "Certificates" },
  ];
  const completed = steps.filter((x) => x.done).length;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Organizer workspace"
        title={`Welcome, ${user.name.split(" ")[0]}`}
        description="Track live check-ins, explore event turnout, and manage attendees and certificates."
        actions={
          <>
            <ButtonLink variant="secondary" href="/organizer/events">All events</ButtonLink>
            <ButtonLink href="/organizer/events/new">New event</ButtonLink>
          </>
        }
      />

      {/* Level 1: What needs my attention right now */}
      {s.live.length > 0 && (
        <section aria-labelledby="live-heading">
          <div className="mb-3 flex items-center gap-2.5">
            <h2 id="live-heading" className="flex items-center gap-2 text-lg font-bold tracking-tight text-ink">
              <Radio className="size-5 text-ok" aria-hidden /> Check-in open now
            </h2>
            <Badge tone="ok" pulse>{s.live.length} live</Badge>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {s.live.map((e) => {
              const pct = e._count.registrations > 0 ? Math.round((e.present / e._count.registrations) * 100) : 0;
              return (
                <Card key={e.id} className="flex flex-col justify-between gap-4 border-emerald-200 bg-ok-soft/30 p-5 transition-colors hover:border-emerald-300 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <Link href={`/organizer/events/${e.id}`} className="truncate text-base font-bold text-ink transition-colors hover:text-brand">
                      {e.name}
                    </Link>
                    <p className="mt-0.5 text-sm text-muted">
                      <span className="font-semibold tabular-nums text-ink">{e.present}</span> of{" "}
                      <span className="tabular-nums">{e._count.registrations}</span> checked in ({pct}%)
                      {e._count.days > 1 && e.days.length > 0 ? ` · ${e.days.map((d) => `day ${d.dayNumber}`).join(", ")} open` : ""}
                    </p>
                    {e._count.registrations > 0 && (
                      <div className="mt-2.5 max-w-xs">
                        <ProgressBar value={e.present} max={e._count.registrations} label={`${e.name} attendance progress`} />
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <ButtonLink variant="secondary" href={`/organizer/events/${e.id}/checkin`}>
                      <QrCode className="size-4" aria-hidden /> QR
                    </ButtonLink>
                    <ButtonLink href={`/organizer/events/${e.id}/attendance`}>
                      Manage
                    </ButtonLink>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {/* Level 2: How are my events performing? */}
      <section aria-labelledby="overview-heading">
        <h2 id="overview-heading" className="mb-3 text-lg font-bold tracking-tight text-ink">Overview</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <MetricLinkCard
            href="/organizer/events"
            label="Events"
            value={s.events}
            icon={<CalendarDays />}
            hint={s.live.length > 0 ? `${s.live.length} active check-in` : "Explore all events"}
          />
          <MetricLinkCard
            href="/organizer/events"
            label="Registered"
            value={s.participants}
            icon={<Users />}
            hint="Confirmed going"
          />
          <MetricLinkCard
            href="/organizer/events"
            label="Present"
            value={s.attendance}
            icon={<UserCheck />}
            hint={overallRate !== null ? `${overallRate}% overall turnout` : "Checked in"}
          />
          <MetricLinkCard
            href="/organizer/certificates"
            label="Certificates"
            value={s.certificates}
            icon={<FileBadge2 />}
            hint="Issued & verifiable"
          />
        </div>
      </section>

      {/* Level 3: Explore recent events */}
      <section aria-labelledby="recent-heading">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="recent-heading" className="text-lg font-bold tracking-tight text-ink">Recent events</h2>
          {s.recent.length > 0 && (
            <Link
              href="/organizer/events"
              className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-brand transition-colors hover:text-brand-hover"
            >
              Explore all events <ArrowRight className="size-4" aria-hidden />
            </Link>
          )}
        </div>
        {s.recent.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-white px-6 py-12 text-center">
            <EmptyStateIllustration variant="events" />
            <p className="mt-4 text-base font-semibold text-ink">Your next gathering starts here</p>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
              Create an event, import its registered participants, then open check-in.
            </p>
            <div className="mt-5 flex justify-center">
              <ButtonLink href="/organizer/events/new">Create an event</ButtonLink>
            </div>
          </div>
        ) : (
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Event</th>
                <th className={th}>Going</th>
                <th className={th}>Turnout</th>
                <th className={th}>Certificates</th>
                <th className={th}>Status</th>
                <th className={th}>Quick actions</th>
              </tr>
            </thead>
            <tbody>
              {s.recent.map((e) => {
                const pct = e._count.registrations > 0 ? Math.round((e.present / e._count.registrations) * 100) : 0;
                return (
                  <tr key={e.id} className="group transition-colors hover:bg-brand-soft/20">
                    <td className={td}>
                      <Link href={`/organizer/events/${e.id}`} className="font-semibold text-ink transition-colors group-hover:text-brand">
                        {e.name}
                      </Link>
                    </td>
                    <td className={`${td} tabular-nums`}>{e._count.registrations}</td>
                    <td className={td}>
                      <div className="min-w-28 space-y-1">
                        <div className="flex items-center justify-between text-xs tabular-nums">
                          <span className="font-medium text-ink">{e.present}</span>
                          <span className="text-muted">{e._count.registrations > 0 ? `${pct}%` : "—"}</span>
                        </div>
                        {e._count.registrations > 0 && (
                          <ProgressBar value={e.present} max={e._count.registrations} label={`${e.name} turnout`} />
                        )}
                      </div>
                    </td>
                    <td className={`${td} tabular-nums`}>
                      {e._count.certificates}
                      {e.certificateEnabled && e.certificateTemplateId && e.present > e._count.certificates && (
                        <span className="ml-1.5 text-xs text-muted">({e.present} eligible)</span>
                      )}
                    </td>
                    <td className={td}>
                      <EventStatusBadge status={e.status} />
                    </td>
                    <td className={td}>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold">
                        <Link href={`/organizer/events/${e.id}/participants`} className="text-muted transition-colors hover:text-brand">
                          Guests
                        </Link>
                        <Link href={`/organizer/events/${e.id}/attendance`} className="text-muted transition-colors hover:text-brand">
                          Check-in
                        </Link>
                        <Link href={`/organizer/events/${e.id}/checkin`} className="text-brand transition-colors hover:text-brand-hover">
                          QR
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        )}
      </section>

      {/* Onboarding checklist shown only while incomplete */}
      {completed < steps.length && (
        <section aria-labelledby="start-heading">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 id="start-heading" className="text-lg font-bold tracking-tight text-ink">Getting started</h2>
            <span className="text-sm font-semibold tabular-nums text-brand">{completed} of {steps.length} complete</span>
          </div>
          <div className="mb-4">
            <ProgressBar value={completed} max={steps.length} label="Onboarding progress" />
          </div>
          <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {steps.map((step) => (
              <li key={step.title}>
                <Card
                  className={`flex h-full flex-col gap-3 p-4 transition-colors ${
                    step.done ? "border-emerald-200 bg-ok-soft/25" : "hover:border-brand/35"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`grid size-9 shrink-0 place-items-center rounded-lg ${
                        step.done ? "bg-ok text-white" : "bg-brand-soft text-brand"
                      }`}
                    >
                      {step.done ? <Check className="size-4.5" aria-hidden /> : <step.icon className="size-4.5" aria-hidden />}
                    </span>
                    <div>
                      <p className="font-semibold text-ink">{step.title}</p>
                      <p className="mt-0.5 text-sm text-muted">{step.text}</p>
                    </div>
                  </div>
                  {!step.done && (
                    <Link
                      href={step.href}
                      className="mt-auto inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-brand transition-colors hover:text-brand-hover"
                    >
                      {step.cta} <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  )}
                </Card>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Level 4: Insights, community impact & achievements */}
      <section aria-labelledby="reputation-heading">
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 id="reputation-heading" className="flex items-center gap-2 text-lg font-bold tracking-tight text-ink">
                <Trophy className="size-4.5 text-gold" aria-hidden /> Community impact
              </h2>
              <p className="mt-1 text-sm text-muted">
                Recognition is earned from verified attendance at completed public events.
              </p>
            </div>
            <div className="rounded-xl border border-line bg-surface/60 px-4 py-2 text-right">
              <p className="text-2xl font-bold tabular-nums text-ink">
                {reputation?.metrics.score.toLocaleString() ?? "0"}
              </p>
              <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">Impact points</p>
            </div>
          </div>

          {reputation ? (
            <>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-y border-line/70 py-3 text-sm text-muted">
                <span>
                  <strong className="font-semibold tabular-nums text-ink">{reputation.metrics.qualifyingEvents}</strong> qualifying event{reputation.metrics.qualifyingEvents === 1 ? "" : "s"}
                </span>
                <span>
                  <strong className="font-semibold tabular-nums text-ink">{reputation.metrics.uniqueParticipants}</strong> unique attendee{reputation.metrics.uniqueParticipants === 1 ? "" : "s"}
                </span>
                <span>
                  {reputation.metrics.eligibleRegistrations > 0 ? (
                    <>
                      <strong className="font-semibold tabular-nums text-ink">{Math.round(reputation.metrics.attendanceRate * 100)}%</strong> verified attendance ({reputation.metrics.eligibleRegistrations} finalized)
                    </>
                  ) : (
                    "Attendance reliability appears after a completed event with a saved roster"
                  )}
                </span>
              </div>

              <div className="mt-4">
                <AchievementList
                  achievements={reputation.achievements}
                  emptyText="Complete a public event with verified attendance to earn your first organizer recognition."
                />
              </div>

              <details className="group mt-4 rounded-xl border border-line bg-surface/40">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand">
                  <span>Explore all organizer milestones</span>
                  <ChevronDown className="size-4 text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden />
                </summary>
                <div className="border-t border-line bg-white p-4">
                  <AchievementJourney scope="ORGANIZER" earned={reputation.achievements} />
                </div>
              </details>
            </>
          ) : (
            <p className="mt-3 text-sm text-muted">
              Your impact metrics will appear after a public event is completed and attendance is verified.
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <ButtonLink variant="secondary" href="/leaderboard?tab=organizers">
              Organizer leaderboard
            </ButtonLink>
            <ButtonLink variant="secondary" href={`/o/${profile.slug}`}>
              <ExternalLink className="size-4" aria-hidden /> View public profile
            </ButtonLink>
          </div>
        </Card>
      </section>

      {/* Compact public page share strip */}
      <Card className="p-4 sm:p-5" aria-labelledby="public-page-heading">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
              <Globe className="size-5" aria-hidden />
            </span>
            <div>
              <h2 id="public-page-heading" className="text-sm font-bold text-ink">Your public organizer page</h2>
              <p className="text-xs text-muted">Share one link for all your published events. Drafts stay private.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:min-w-[28rem]">
            <div className="min-w-48 flex-1">
              <Input readOnly value={publicUrl} aria-label="Your public page URL" className="font-mono text-xs" />
            </div>
            <CopyButton value={publicUrl} label="Copy" />
            <ButtonLink variant="secondary" href="/organizer/profile">Edit</ButtonLink>
          </div>
        </div>
      </Card>
    </div>
  );
}
