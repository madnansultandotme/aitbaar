import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, ListOrdered, Ticket } from "lucide-react";
import { Badge, Card, Notice } from "@/components/ui";
import { LocalDateTime } from "@/components/local-time";
import type { PublicRegistration } from "@/server/services/registration.service";
import { RegisterDialog } from "./register-dialog";

type GuestRegistration = {
  status: "GOING" | "PENDING" | "WAITLIST" | "NOT_GOING";
  notGoingReason: "DECLINED" | "CANCELLED" | null;
  registrationId: string;
  ticketName: string | null;
} | null;

const AVAILABILITY_TONE = { ON_SALE: "ok", SOLD_OUT: "bad", NOT_YET: "neutral", ENDED: "neutral" } as const;
const AVAILABILITY_TEXT = { ON_SALE: "Available", SOLD_OUT: "Sold out", NOT_YET: "Not on sale yet", ENDED: "Sales ended" } as const;

function GuestStatus({ guest }: { guest: NonNullable<GuestRegistration> }) {
  const view =
    guest.status === "GOING"
      ? {
          icon: CheckCircle2,
          toneClasses: "border-emerald-200 bg-ok-soft/45",
          iconClasses: "bg-ok-soft text-ok border-emerald-200",
          title: "You're registered",
          text: "Check in at the event with this email address.",
        }
      : guest.status === "PENDING"
        ? {
            icon: Clock,
            toneClasses: "border-amber-200 bg-warn-soft/40",
            iconClasses: "bg-warn-soft text-warn border-amber-200",
            title: "Pending approval",
            text: "The organizer is reviewing your registration.",
          }
        : {
            icon: ListOrdered,
            toneClasses: "border-brand-border bg-brand-soft/45",
            iconClasses: "bg-brand-soft text-brand border-brand-border",
            title: "You're on the waitlist",
            text: "The organizer may approve you if a place opens up.",
          };
  const Icon = view.icon;
  return (
    <div className={`aitbaar-reveal-up rounded-xl border p-4 ${view.toneClasses}`}>
      <div className="flex items-start gap-3">
        <span className={`grid size-10 shrink-0 place-items-center rounded-xl border ${view.iconClasses}`} aria-hidden>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 space-y-1.5 text-sm">
          <p className="text-base font-semibold text-ink">{view.title}</p>
          <p className="text-muted">{view.text}</p>
          <p className="pt-0.5 text-xs text-muted">
            Registration ID{" "}
            <span className="rounded bg-white px-1.5 py-0.5 font-mono font-semibold text-ink ring-1 ring-line">
              {guest.registrationId}
            </span>
            {guest.ticketName && <> · {guest.ticketName}</>}
          </p>
          <Link
            href="/certificates"
            className="inline-flex min-h-9 items-center gap-1 font-semibold text-brand transition-colors hover:text-brand-hover"
          >
            Manage in My certificates
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Registration card for the public event page. Hidden when the organizer has not turned registration on. */
export function RegistrationCard({
  eventSlug,
  eventName,
  registration,
  guest,
}: {
  eventSlug: string;
  eventName: string;
  registration: PublicRegistration;
  guest: GuestRegistration;
}) {
  if (registration.state === "CLOSED" && (registration.reason === "DISABLED" || registration.reason === "NOT_PUBLIC")) return null;
  const active = guest && guest.status !== "NOT_GOING";
  const opensAt = registration.tickets
    .map((t) => t.salesStartAt)
    .filter((d): d is Date => Boolean(d))
    .sort((a, b) => a.getTime() - b.getTime())[0];

  return (
    <Card className="aitbaar-card-shadow mt-6 p-5 sm:p-6" aria-labelledby="register-heading">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 id="register-heading" className="flex items-center gap-2.5 text-lg font-semibold text-ink">
          <span className="grid size-8 place-items-center rounded-lg bg-brand-soft text-brand" aria-hidden>
            <Ticket className="size-4" />
          </span>
          Registration
        </h2>
        {!active && (
          <Badge
            tone={registration.state === "OPEN" ? "ok" : registration.state === "WAITLIST" ? "warn" : "neutral"}
            pulse={registration.state === "OPEN"}
            dot={registration.state !== "OPEN"}
          >
            {registration.state === "OPEN" ? "Open" : registration.state === "WAITLIST" ? "Waitlist" : registration.state === "FULL" ? "Full" : "Closed"}
          </Badge>
        )}
      </div>

      {registration.reason === "EVENT_CANCELLED" ? (
        <div className="space-y-3">
          <Notice tone="bad">This event has been cancelled by the organizer. Registration and check-in are closed.</Notice>
          {active && <p className="text-sm text-muted">Your registration ID is <span className="font-mono font-semibold text-ink">{guest.registrationId}</span>.</p>}
        </div>
      ) : active ? (
        <GuestStatus guest={guest} />
      ) : (
        <div className="space-y-4">
          {registration.showTicketNames && (
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
              {registration.tickets.map((t) => (
                <li key={t.id} className="flex flex-wrap items-start justify-between gap-3 bg-white px-4 py-3.5 text-sm">
                  <span className="min-w-0">
                    <span className="font-semibold text-ink">{t.name}</span>
                    {t.description && <span className="mt-0.5 block text-muted">{t.description}</span>}
                    {t.requireApproval && <span className="mt-1 block text-xs font-medium text-warn">Requires organizer approval</span>}
                  </span>
                  <Badge tone={AVAILABILITY_TONE[t.availability]} dot>{AVAILABILITY_TEXT[t.availability]}</Badge>
                </li>
              ))}
            </ul>
          )}

          {registration.state === "OPEN" || registration.state === "WAITLIST" ? (
            <>
              {registration.state === "WAITLIST" && (
                <Notice tone="warn">This event is currently at capacity. You can join the waitlist in case a spot opens.</Notice>
              )}
              {!registration.showTicketNames && registration.tickets[0]?.requireApproval && (
                <p className="text-sm text-muted">Registrations require the organizer&apos;s approval before confirmation.</p>
              )}
              <RegisterDialog eventSlug={eventSlug} eventName={eventName} registration={registration} />
            </>
          ) : registration.state === "FULL" ? (
            <Notice>Registration is full.</Notice>
          ) : registration.reason === "NOT_YET_ON_SALE" && opensAt ? (
            <Notice>
              Registration opens <LocalDateTime value={opensAt} />.
            </Notice>
          ) : (
            <Notice>Registration is closed.</Notice>
          )}
          {guest?.status === "NOT_GOING" && guest.notGoingReason === "DECLINED" && (
            <p className="text-sm text-muted">Your earlier registration was declined. Please contact the organizer.</p>
          )}
        </div>
      )}
    </Card>
  );
}
