import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  ExternalLink,
  FileBadge2,
  Globe,
  ImageIcon,
  QrCode,
  Radio,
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
import { Badge, ButtonLink, Card, Input, PageHeader, ProgressBar, StatCard, TableWrap, td, th } from "@/components/ui";
import { EmptyStateIllustration } from "@/components/visual";
import { CopyButton } from "@/components/client";
import { EventStatusBadge } from "@/features/events/status-badge";

export const metadata = { title: "Dashboard" };

export default async function OrganizerDashboard() {
  const user = await requirePageOrganizer();
  const profile = await ensureOrganizerProfile(user);
  const [s, reputation] = await Promise.all([
    getDashboardSummary(user),
    getOrganizerReputation(user.id),
  ]);
  const publicUrl = organizerUrl(profile.slug);

  const steps = [
    { done: s.events > 0, icon: CalendarDays, title: "Create an event", text: "Name, date and location.", href: "/organizer/events/new", cta: "New event" },
    { done: s.participants > 0, icon: Upload, title: "Import registered participants", text: "Upload a CSV of names and emails.", href: "/organizer/events", cta: "Open events" },
    { done: s.templates > 0, icon: ImageIcon, title: "Design a certificate", text: "Upload a background and place the name.", href: "/organizer/templates/new", cta: "New template" },
    { done: s.attendance > 0, icon: QrCode, title: "Record attendance", text: "Share the check-in link or QR code.", href: "/organizer/events", cta: "Open events" },
    { done: s.certificates > 0, icon: FileBadge2, title: "Participants get certificates", text: "Eligible attendees generate their own.", href: "/certificates", cta: "Participant portal" },
  ];
  const completed = steps.filter((x) => x.done).length;

  return (
    <>
      <PageHeader
        eyebrow="Organizer Workspace"
        title={`Welcome, ${user.name.split(" ")[0]}`}
        description="Your events, attendance and certificates in one place."
        actions={<ButtonLink href="/organizer/events/new">New event</ButtonLink>}
      />

      <Card className="mb-8 overflow-hidden" aria-labelledby="public-page-heading">
        <div className="bg-brand/4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-white shadow-xs">
                <Globe className="size-5" aria-hidden />
              </span>
              <div>
                <h2 id="public-page-heading" className="text-base font-bold text-ink">Your public page</h2>
                <p className="text-sm text-muted">Anyone can see your published events here. Drafts stay private.</p>
              </div>
            </div>
            <ButtonLink variant="secondary" href="/organizer/profile">Edit public page</ButtonLink>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <div className="min-w-64 flex-1">
              <Input readOnly value={publicUrl} aria-label="Your public page URL" className="font-mono text-xs sm:text-sm" />
            </div>
            <CopyButton value={publicUrl} label="Copy link" />
            <ButtonLink variant="secondary" href={`/o/${profile.slug}`} target="_blank" rel="noreferrer">
              <ExternalLink className="size-4" aria-hidden /> View
            </ButtonLink>
          </div>
        </div>
      </Card>

      <section aria-labelledby="overview-heading">
        <h2 id="overview-heading" className="mb-3 text-lg font-bold tracking-tight text-ink">Overview</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Events" value={s.events} icon={<CalendarDays />} hint="Total created" />
          <StatCard label="Registered" value={s.participants} icon={<Users />} hint="Confirmed going" />
          <StatCard label="Present" value={s.attendance} icon={<UserCheck />} hint="Checked in" />
          <StatCard label="Certificates" value={s.certificates} icon={<FileBadge2 />} hint="Issued & verifiable" />
        </div>
      </section>

      <section aria-labelledby="reputation-heading" className="mt-8">
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 id="reputation-heading" className="text-lg font-semibold text-ink">Community impact</h2>
              <p className="mt-1 text-sm text-muted">Recognition is earned from verified attendance at completed public events.</p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-semibold tabular-nums text-ink">{reputation?.metrics.score.toLocaleString() ?? "0"}</p>
              <p className="text-xs text-muted">impact points</p>
            </div>
          </div>
          {reputation ? (
            <>
              <p className="mt-3 text-sm text-muted">
                {reputation.metrics.qualifyingEvents} qualifying events · {reputation.metrics.uniqueParticipants} unique attendees
                {reputation.metrics.eligibleRegistrations > 0
                  ? ` · ${Math.round(reputation.metrics.attendanceRate * 100)}% verified attendance across ${reputation.metrics.eligibleRegistrations} finalized places`
                  : " · attendance reliability appears after a completed event has a saved roster"}
              </p>
              <div className="mt-4"><AchievementList achievements={reputation.achievements} /></div>
              <details className="mt-4 border-t border-line pt-3">
                <summary className="cursor-pointer text-xs font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                  View organizer impact journey
                </summary>
                <div className="mt-4">
                  <AchievementJourney scope="ORGANIZER" earned={reputation.achievements} />
                </div>
              </details>
            </>
          ) : (
            <p className="mt-3 text-sm text-muted">Your impact metrics will appear after a public event is completed and attendance is verified.</p>
          )}
          <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold">
            <Link href="/leaderboard?tab=organizers" className="text-brand underline">Organizer leaderboard</Link>
            <Link href={`/o/${profile.slug}`} className="text-brand underline">View public profile</Link>
          </div>
        </Card>
      </section>

      {s.live.length > 0 && (
        <section aria-labelledby="live-heading" className="mt-10">
          <div className="mb-3 flex items-center gap-2.5">
            <h2 id="live-heading" className="flex items-center gap-2 text-lg font-bold tracking-tight text-ink">
              <Radio className="size-5 text-ok" aria-hidden /> Check-in open now
            </h2>
            <Badge tone="ok" pulse>{s.live.length} live</Badge>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {s.live.map((e) => (
              <Card key={e.id} className="flex flex-col justify-between gap-4 border-emerald-200 bg-ok-soft/35 p-5 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-ink">{e.name}</p>
                  <p className="mt-0.5 text-sm text-muted">
                    {e.present} of {e._count.registrations} checked in
                    {e._count.days > 1 && e.days.length > 0 ? ` · ${e.days.map((d) => `day ${d.dayNumber}`).join(", ")} open` : ""}
                  </p>
                  <div className="mt-2.5 max-w-xs">
                    <ProgressBar value={e.present} max={e._count.registrations} label={`${e.name} attendance progress`} />
                  </div>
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
            ))}
          </div>
        </section>
      )}

      {completed < steps.length && (
        <section aria-labelledby="start-heading" className="mt-10">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 id="start-heading" className="text-lg font-bold tracking-tight text-ink">Getting started</h2>
            <span className="text-sm font-semibold text-brand">{completed} of {steps.length} complete</span>
          </div>
          <div className="mb-4">
            <ProgressBar value={completed} max={steps.length} label="Onboarding progress" />
          </div>
          <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {steps.map((step) => (
              <li key={step.title}>
                <Card className={`flex h-full flex-col gap-3 p-4 ${step.done ? "border-emerald-200 bg-ok-soft/30" : ""}`}>
                  <div className="flex items-start gap-3">
                    <span
                      className={`grid size-9 shrink-0 place-items-center rounded-lg ${
                        step.done ? "bg-ok text-white" : "bg-brand-soft text-brand"
                      }`}
                    >
                      {step.done ? <Check className="size-5" aria-hidden /> : <step.icon className="size-5" aria-hidden />}
                    </span>
                    <div>
                      <p className="font-semibold text-ink">{step.title}</p>
                      <p className="text-sm text-muted">{step.text}</p>
                    </div>
                  </div>
                  {!step.done && (
                    <Link href={step.href} className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
                      {step.cta} <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  )}
                </Card>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section aria-labelledby="recent-heading" className="mt-10">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="recent-heading" className="text-lg font-bold tracking-tight text-ink">Recent events</h2>
          {s.recent.length > 0 && (
            <Link href="/organizer/events" className="text-sm font-semibold text-brand hover:underline">
              View all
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
                <th className={th}>Participants</th>
                <th className={th}>Present</th>
                <th className={th}>Eligible</th>
                <th className={th}>Certificates</th>
                <th className={th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {s.recent.map((e) => (
                <tr key={e.id}>
                  <td className={td}>
                    <Link href={`/organizer/events/${e.id}`} className="font-semibold text-brand hover:underline">
                      {e.name}
                    </Link>
                  </td>
                  <td className={`${td} tabular-nums`}>{e._count.registrations}</td>
                  <td className={`${td} tabular-nums font-medium`}>{e.present}</td>
                  <td className={`${td} tabular-nums`}>{e.certificateEnabled && e.certificateTemplateId ? e.present : 0}</td>
                  <td className={`${td} tabular-nums`}>{e._count.certificates}</td>
                  <td className={td}>
                    <EventStatusBadge status={e.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </section>

      <div className="mt-8 flex flex-wrap items-center gap-2">
        <ButtonLink variant="secondary" href="/organizer/events">Events</ButtonLink>
        <ButtonLink variant="secondary" href="/organizer/templates">Templates</ButtonLink>
        <ButtonLink variant="secondary" href="/organizer/certificates">Certificates</ButtonLink>
      </div>
    </>
  );
}
