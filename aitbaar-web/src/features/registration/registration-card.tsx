import Link from "next/link";
import { CheckCircle2, Clock, ListOrdered, Ticket } from "lucide-react";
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
      ? { icon: CheckCircle2, title: "You're in", text: "Check in at the event with your email." }
      : guest.status === "PENDING"
        ? { icon: Clock, title: "Pending approval", text: "The organizer is reviewing your registration." }
        : { icon: ListOrdered, title: "You're on the waitlist", text: "The organizer may approve you if a place opens up." };
  const Icon = view.icon;
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 size-6 shrink-0 text-brand" aria-hidden />
      <div className="space-y-1 text-sm">
        <p className="text-base font-semibold">{view.title}</p>
        <p className="text-muted">{view.text}</p>
        <p>
          Registration ID <span className="font-mono font-semibold">{guest.registrationId}</span>
          {guest.ticketName && <> · {guest.ticketName}</>}
        </p>
        <Link href="/certificates" className="font-medium text-brand underline">Manage in My certificates</Link>
      </div>
    </div>
  );
}

/** Luma-style registration card for the public event page. Hidden when the organizer has not turned registration on. */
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
    <Card className="mt-6 p-5 sm:p-6" aria-labelledby="register-heading">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="register-heading" className="flex items-center gap-2 text-lg font-semibold">
          <Ticket className="size-5 text-brand" aria-hidden /> Registration
        </h2>
        {!active && (
          <Badge tone={registration.state === "OPEN" ? "ok" : registration.state === "WAITLIST" ? "warn" : "neutral"}>
            {registration.state === "OPEN" ? "Open" : registration.state === "WAITLIST" ? "Waitlist" : registration.state === "FULL" ? "Full" : "Closed"}
          </Badge>
        )}
      </div>

      {registration.reason === "EVENT_CANCELLED" ? (
        <div className="space-y-3">
          <Notice tone="bad">This event has been cancelled by the organizer. Registration and check-in are closed.</Notice>
          {active && <p className="text-sm text-muted">Your registration ID is <span className="font-mono font-semibold">{guest.registrationId}</span>.</p>}
        </div>
      ) : active ? (
        <GuestStatus guest={guest} />
      ) : (
        <div className="space-y-4">
          {registration.showTicketNames && (
            <ul className="divide-y divide-line rounded-md border border-line">
              {registration.tickets.map((t) => (
                <li key={t.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 text-sm">
                  <span className="min-w-0">
                    <span className="font-semibold">{t.name}</span>
                    {t.description && <span className="block text-muted">{t.description}</span>}
                    {t.requireApproval && <span className="block text-xs text-muted">Requires approval</span>}
                  </span>
                  <Badge tone={AVAILABILITY_TONE[t.availability]}>{AVAILABILITY_TEXT[t.availability]}</Badge>
                </li>
              ))}
            </ul>
          )}

          {registration.state === "OPEN" || registration.state === "WAITLIST" ? (
            <>
              {registration.state === "WAITLIST" && <p className="text-sm text-muted">This event is full. You can join the waitlist.</p>}
              {!registration.showTicketNames && registration.tickets[0]?.requireApproval && (
                <p className="text-sm text-muted">Registrations need the organizer&apos;s approval.</p>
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
