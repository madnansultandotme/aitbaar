import Link from "next/link";
import { Award, CalendarCheck, Check, Circle, Lock, Radio, X } from "lucide-react";
import { Badge, Card, formatDate, ProgressBar } from "@/components/ui";
import { ProgressJourney, type JourneyStep } from "@/components/visual";
import { scheduleRangeText } from "@/lib/events/schedule";
import { CancelRegistrationButton, DownloadLink, GenerateButton } from "./portal-client";
import type { DayCertificateState, PortalCompletion, PortalDay } from "@/server/services/certificate.service";

interface Item {
  eventId: string;
  eventName: string;
  startDate: Date;
  endDate: Date;
  totalDays: number;
  multiDay: boolean;
  registrationStatus: "GOING" | "PENDING" | "WAITLIST" | "NOT_GOING";
  registrationId: string;
  ticketName: string | null;
  canCancel: boolean;
  days: PortalDay[];
  completion: PortalCompletion | null;
}

const DAY_BADGE: Partial<Record<DayCertificateState, { tone: "ok" | "neutral" | "warn" | "bad" | "brand"; text: string; pulse?: boolean }>> = {
  AVAILABLE: { tone: "ok", text: "Attended" },
  GENERATED: { tone: "ok", text: "Attended" },
  NOT_AVAILABLE: { tone: "ok", text: "Attended" },
  REVOKED: { tone: "bad", text: "Revoked" },
  ABSENT: { tone: "neutral", text: "Not recorded" },
  UPCOMING: { tone: "neutral", text: "Upcoming" },
  CHECKIN_OPEN: { tone: "warn", text: "Check-in open", pulse: true },
};

function deriveJourney(item: Item): JourneyStep[] {
  const registered = item.registrationStatus === "GOING";
  const attendedAny = item.days.some(
    (d) => d.state === "AVAILABLE" || d.state === "GENERATED" || d.state === "NOT_AVAILABLE",
  );
  const eligibleAny =
    item.days.some((d) => d.state === "AVAILABLE" || d.state === "GENERATED") ||
    item.completion?.state === "AVAILABLE" ||
    item.completion?.state === "GENERATED";
  const generatedAny =
    item.days.some((d) => d.state === "GENERATED") ||
    item.completion?.state === "GENERATED";

  return [
    {
      key: "registration",
      label: "Registered",
      state: registered ? "complete" : item.registrationStatus === "PENDING" ? "current" : "upcoming",
    },
    {
      key: "attendance",
      label: "Attended",
      state: attendedAny
        ? "complete"
        : item.days.some((d) => d.state === "CHECKIN_OPEN")
          ? "current"
          : "upcoming",
    },
    {
      key: "eligibility",
      label: "Eligible",
      state: eligibleAny ? "complete" : attendedAny ? "current" : "upcoming",
    },
    {
      key: "certificate",
      label: "Certificate",
      state: generatedAny ? "complete" : eligibleAny ? "current" : "upcoming",
    },
    {
      key: "verification",
      label: "Verified",
      state: generatedAny ? "complete" : "upcoming",
    },
  ];
}

export function EventCertificateCard({ item, detailed = false }: { item: Item; detailed?: boolean }) {
  const dateText = item.multiDay ? scheduleRangeText(item.startDate, item.endDate) : formatDate(item.startDate);
  const steps = deriveJourney(item);

  return (
    <Card className="overflow-hidden p-0 aitbaar-card-shadow">
      <div className="border-b border-line/70 bg-gradient-to-br from-brand-soft/45 to-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-ink">
              {detailed ? (
                item.eventName
              ) : (
                <Link href={`/certificates/${item.eventId}`} className="transition-colors hover:text-brand">
                  {item.eventName}
                </Link>
              )}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {dateText}
              {item.multiDay ? ` · ${item.totalDays} days` : ""}
            </p>
            {item.ticketName && (
              <p className="mt-1 text-xs text-muted">Ticket: {item.ticketName}</p>
            )}
          </div>
          {item.registrationStatus === "PENDING" && <Badge tone="warn" dot>Pending approval</Badge>}
          {item.registrationStatus === "WAITLIST" && <Badge tone="brand" dot>Waitlist</Badge>}
        </div>

        <ProgressJourney steps={steps} compact className="mt-4" />
      </div>

      <div className="p-4 sm:p-5">
        {item.registrationStatus === "GOING" ? (
          item.multiDay ? <MultiDay item={item} /> : <SingleDay item={item} />
        ) : item.registrationStatus === "NOT_GOING" ? (
          <div className="space-y-3">
            <p className="text-sm text-muted">
              Your registration is no longer active. Recorded attendance and any existing certificates are shown below; contact the organizer if you believe a certificate is missing.
            </p>
            {item.days.length > 0 && (item.multiDay ? <MultiDay item={item} /> : <SingleDay item={item} />)}
          </div>
        ) : (
          <p className="text-sm text-muted">
            {item.registrationStatus === "PENDING"
              ? "The organizer is reviewing your registration. You can check in and get certificates once you are approved."
              : "The event is full. The organizer may approve you if a place opens up."}
          </p>
        )}

        {item.canCancel && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
            <p className="text-xs text-muted">
              Registration ID <span className="font-mono font-medium text-ink">{item.registrationId}</span>
            </p>
            <CancelRegistrationButton eventId={item.eventId} eventName={item.eventName} />
          </div>
        )}
      </div>
    </Card>
  );
}

function SingleDay({ item }: { item: Item }) {
  const day = item.days[0];
  if (!day) return null;
  return (
    <div className="space-y-3">
      {day.state !== "ABSENT" && day.state !== "UPCOMING" && day.state !== "CHECKIN_OPEN" && (
        <Badge tone={day.state === "REVOKED" ? "bad" : "ok"} dot>
          {day.state === "REVOKED" ? "Certificate revoked" : "Attended"}
        </Badge>
      )}
      {day.state === "UPCOMING" && (
        <p className="text-sm text-muted">This event has not happened yet. Check in once the organizer opens attendance to qualify for a certificate.</p>
      )}
      {day.state === "CHECKIN_OPEN" && (
        <p className="text-sm text-muted">Check-in is open now. Scan the venue QR code or use the link shared by the organizer, then return here.</p>
      )}
      {day.state === "ABSENT" && (
        <div className="flex items-start gap-2.5 rounded-lg border border-line bg-surface/70 px-3.5 py-2.5 text-sm text-muted">
          <Lock className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
          <span>Certificate unavailable because attendance was not recorded for this event. Contact the organizer if you attended in person.</span>
        </div>
      )}
      {day.state === "NOT_AVAILABLE" && (
        <p className="text-sm text-muted">Your attendance is recorded, but the organizer has not enabled a certificate template for this event.</p>
      )}
      {day.state === "REVOKED" && (
        <p className="text-sm text-muted">This certificate has been revoked by the organizer and is no longer valid on public verification pages.</p>
      )}
      {day.state === "AVAILABLE" && (
        <div className="aitbaar-reveal-up">
          <GenerateButton eventId={item.eventId} dayId={day.dayId} />
        </div>
      )}
      {day.state === "GENERATED" && day.certificateId && <CertificateRow certificateId={day.certificateId} />}
    </div>
  );
}

function DayMarker({ state }: { state: DayCertificateState }) {
  if (state === "AVAILABLE" || state === "GENERATED" || state === "NOT_AVAILABLE") {
    return (
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ok text-white" aria-hidden>
        <Check className="size-3.5" strokeWidth={2.5} />
      </span>
    );
  }
  if (state === "CHECKIN_OPEN") {
    return (
      <span className="grid size-6 shrink-0 place-items-center rounded-full border border-amber-300 bg-warn-soft text-warn" aria-hidden>
        <Radio className="size-3.5 aitbaar-live-dot" />
      </span>
    );
  }
  if (state === "REVOKED") {
    return (
      <span className="grid size-6 shrink-0 place-items-center rounded-full border border-red-200 bg-bad-soft text-bad" aria-hidden>
        <X className="size-3.5" strokeWidth={2.5} />
      </span>
    );
  }
  return (
    <span className="grid size-6 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted" aria-hidden>
      <Circle className="size-2.5" />
    </span>
  );
}

function MultiDay({ item }: { item: Item }) {
  const attendedCount = item.days.filter(
    (d) => d.state === "AVAILABLE" || d.state === "GENERATED" || d.state === "NOT_AVAILABLE",
  ).length;
  return (
    <div className="space-y-5">
      <section aria-label="Days">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <CalendarCheck className="size-4 text-brand" aria-hidden /> Attendance timeline
          </h3>
          <span className="text-xs font-medium tabular-nums text-muted">
            {attendedCount} of {item.totalDays} days attended
          </span>
        </div>
        <ol className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {item.days.map((d) => {
            const badge = DAY_BADGE[d.state];
            return (
              <li key={d.dayId} className="space-y-3 bg-white p-3.5 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <DayMarker state={d.state} />
                    <p className="text-sm">
                      <span className="font-semibold text-ink">Day {d.dayNumber}</span>
                      {d.label && <span className="text-muted"> · {d.label}</span>}
                      <span className="ml-2 text-muted">{formatDate(d.date)}</span>
                    </p>
                  </div>
                  {badge && <Badge tone={badge.tone} dot={!badge.pulse} pulse={badge.pulse}>{badge.text}</Badge>}
                </div>
                {d.state === "AVAILABLE" && (
                  <GenerateButton eventId={item.eventId} dayId={d.dayId} label={`Generate day ${d.dayNumber} certificate`} />
                )}
                {d.state === "GENERATED" && d.certificateId && <CertificateRow certificateId={d.certificateId} />}
                {d.state === "NOT_AVAILABLE" && (
                  <p className="pl-9 text-xs text-muted">Attendance recorded. A certificate template is not enabled for this day yet.</p>
                )}
                {d.state === "CHECKIN_OPEN" && (
                  <p className="pl-9 text-xs text-muted">Check-in is open for this day. Scan the venue QR code or use the link shared by the organizer.</p>
                )}
                {d.state === "ABSENT" && (
                  <p className="pl-9 text-xs text-muted">Attendance was not recorded for this day, so no day certificate can be issued.</p>
                )}
                {d.state === "REVOKED" && (
                  <p className="pl-9 text-xs text-muted">This day&apos;s certificate was revoked by the organizer.</p>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {item.completion && (
        <section aria-label="Completion certificate">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
            <Award className="size-4 text-brand" aria-hidden /> Completion certificate
          </h3>
          <CompletionCard eventId={item.eventId} completion={item.completion} />
        </section>
      )}
    </div>
  );
}

function CompletionCard({ eventId, completion: c }: { eventId: string; completion: PortalCompletion }) {
  const rule = c.required >= c.total ? `all ${c.total} days` : `at least ${c.required} of ${c.total} days`;
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="text-muted">
          Requires attending <span className="font-medium text-ink">{rule}</span>.
        </p>
        <span className="font-semibold tabular-nums text-ink">
          {c.attended} / {c.required} required
        </span>
      </div>
      <ProgressBar value={Math.min(c.attended, c.required)} max={Math.max(1, c.required)} label="Completion certificate progress" />
      {c.state === "IN_PROGRESS" && (
        <p className="text-sm text-ink">
          {c.missing === 1 ? "Attend 1 more day to unlock this certificate." : `Attend ${c.missing} more days to unlock this certificate.`}
        </p>
      )}
      {c.state === "WAITING_FOR_EVENT" && (
        <p className="text-sm text-muted">You met the attendance requirement. This certificate will unlock once the organizer marks the event completed.</p>
      )}
      {c.state === "AVAILABLE" && (
        <GenerateButton eventId={eventId} kind="COMPLETION" label="Generate completion certificate" />
      )}
      {c.state === "GENERATED" && c.certificateId && <CertificateRow certificateId={c.certificateId} />}
      {c.state === "REVOKED" && <Badge tone="bad" dot>Certificate revoked</Badge>}
    </div>
  );
}

function CertificateRow({ certificateId }: { certificateId: string }) {
  return (
    <div className="aitbaar-reveal-up space-y-3 rounded-lg border border-emerald-200 bg-ok-soft/45 p-3.5">
      <p className="text-sm text-muted">
        Certificate ID: <span className="font-mono font-medium text-ink">{certificateId}</span>
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <DownloadLink certificateId={certificateId} />
        <Link
          href={`/verify/${certificateId}`}
          className="inline-flex min-h-11 items-center px-1 text-sm font-semibold text-brand underline hover:text-brand-hover"
        >
          Public verification page
        </Link>
      </div>
    </div>
  );
}
