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
import { organizerUrl } from "@/lib/qr";
import { ButtonLink, Card, EmptyState, Input, PageHeader, StatCard, TableWrap, td, th } from "@/components/ui";
import { CopyButton } from "@/components/client";
import { EventStatusBadge } from "@/features/events/status-badge";

export const metadata = { title: "Dashboard" };

export default async function OrganizerDashboard() {
  const user = await requirePageOrganizer();
  const [s, profile] = await Promise.all([getDashboardSummary(user), ensureOrganizerProfile(user)]);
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
        title={`Welcome, ${user.name.split(" ")[0]}`}
        description="Your events, attendance and certificates in one place."
        actions={<ButtonLink href="/organizer/events/new">New event</ButtonLink>}
      />

      <Card className="mb-8 p-5" aria-labelledby="public-page-heading">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-brand-soft text-brand">
              <Globe className="size-5" aria-hidden />
            </span>
            <div>
              <h2 id="public-page-heading" className="text-base font-semibold">Your public page</h2>
              <p className="text-sm text-muted">Anyone can see your published events here. Drafts stay private.</p>
            </div>
          </div>
          <ButtonLink variant="secondary" href="/organizer/profile">Edit public page</ButtonLink>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="min-w-64 flex-1">
            <Input readOnly value={publicUrl} aria-label="Your public page URL" />
          </div>
          <CopyButton value={publicUrl} label="Copy link" />
          <ButtonLink variant="secondary" href={`/o/${profile.slug}`} target="_blank" rel="noreferrer">
            <ExternalLink className="size-4" aria-hidden /> View
          </ButtonLink>
        </div>
      </Card>

      <section aria-labelledby="overview-heading">
        <h2 id="overview-heading" className="mb-3 text-lg font-semibold">Your events</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Events" value={s.events} icon={<CalendarDays />} />
          <StatCard label="Registered" value={s.participants} icon={<Users />} hint="Registrations" />
          <StatCard label="Present" value={s.attendance} icon={<UserCheck />} hint="Checked in" />
          <StatCard label="Certificates" value={s.certificates} icon={<FileBadge2 />} />
        </div>
      </section>

      {s.live.length > 0 && (
        <section aria-labelledby="live-heading" className="mt-10">
          <h2 id="live-heading" className="mb-3 flex items-center gap-2 text-lg font-semibold">
            <Radio className="size-5 text-ok" aria-hidden /> Check-in open now
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {s.live.map((e) => (
              <Card key={e.id} className="flex items-center justify-between gap-4 p-4">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{e.name}</p>
                  <p className="text-sm text-muted">
                    {e.present} of {e._count.registrations} checked in
                    {e._count.days > 1 && e.days.length > 0 ? ` · ${e.days.map((d) => `day ${d.dayNumber}`).join(", ")} open` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <ButtonLink variant="secondary" href={`/organizer/events/${e.id}/checkin`}>
                    <QrCode className="size-4" aria-hidden /> QR
                  </ButtonLink>
                  <ButtonLink variant="secondary" href={`/organizer/events/${e.id}/attendance`}>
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
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id="start-heading" className="text-lg font-semibold">Getting started</h2>
            <span className="text-sm text-muted">{completed} of {steps.length} done</span>
          </div>
          <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {steps.map((step) => (
              <li key={step.title}>
                <Card className={`flex h-full flex-col gap-3 p-4 ${step.done ? "bg-surface" : ""}`}>
                  <div className="flex items-start gap-3">
                    <span
                      className={`grid size-9 shrink-0 place-items-center rounded-md ${
                        step.done ? "bg-ok-soft text-ok" : "bg-brand-soft text-brand"
                      }`}
                    >
                      {step.done ? <Check className="size-5" aria-hidden /> : <step.icon className="size-5" aria-hidden />}
                    </span>
                    <div>
                      <p className="font-semibold">{step.title}</p>
                      <p className="text-sm text-muted">{step.text}</p>
                    </div>
                  </div>
                  {!step.done && (
                    <Link href={step.href} className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-brand underline">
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
        <h2 id="recent-heading" className="mb-3 text-lg font-semibold">Recent events</h2>
        {s.recent.length === 0 ? (
          <EmptyState
            title="No events yet"
            description="Create an event, import its registered participants, then open attendance."
            action={<ButtonLink href="/organizer/events/new">Create your first event</ButtonLink>}
          />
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
                    <Link href={`/organizer/events/${e.id}`} className="font-medium text-brand underline">
                      {e.name}
                    </Link>
                  </td>
                  <td className={`${td} tabular-nums`}>{e._count.registrations}</td>
                  <td className={`${td} tabular-nums`}>{e.present}</td>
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

      <div className="mt-10 flex flex-wrap items-center gap-2">
        <ButtonLink variant="secondary" href="/organizer/events">Events</ButtonLink>
        <ButtonLink variant="secondary" href="/organizer/templates">Templates</ButtonLink>
        <ButtonLink variant="secondary" href="/organizer/certificates">Certificates</ButtonLink>
      </div>
    </>
  );
}
