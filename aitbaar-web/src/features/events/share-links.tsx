import { Download, ExternalLink, Monitor } from "lucide-react";
import { Badge, ButtonLink, Card, Input, Notice } from "@/components/ui";
import { CopyButton } from "@/components/client";
import { attendanceUrl, eventPublicUrl } from "@/lib/qr";
import { PUBLIC_EVENT_STATUSES } from "@/lib/public-pages";
import type { EventStatus } from "@/generated/prisma/client";

interface Props {
  eventId: string;
  eventSlug: string;
  attendanceToken: string;
  organizerSlug: string;
  status: EventStatus;
  attendanceOpen: boolean;
  checkInMode: "EVENT_LINK" | "DAY_LINKS";
  days: { id: string; dayNumber: number; label: string | null; attendanceStatus: "OPEN" | "CLOSED"; attendanceToken: string | null }[];
}

/**
 * The links an organizer shares for an event, side by side:
 *  - the public event page (anyone, for information), live once the event is published;
 *  - the check-in link and QR code (attendees on site), which is private and never shown publicly.
 * With a link per day, every day gets its own check-in link.
 */
export function ShareLinks({ eventId, eventSlug, attendanceToken, organizerSlug, status, attendanceOpen, checkInMode, days }: Props) {
  const publicUrl = eventPublicUrl(organizerSlug, eventSlug);
  const checkInUrl = attendanceUrl(attendanceToken);
  const publicLive = PUBLIC_EVENT_STATUSES.includes(status);
  const perDay = checkInMode === "DAY_LINKS" && days.length > 1;

  return (
    <Card className="p-5 sm:p-6" aria-labelledby="share-heading">
      <div className="mb-5">
        <h2 id="share-heading" className="text-base font-bold text-ink">Share this event</h2>
        <p className="mt-1 text-sm text-muted">Two kinds of link. The public page is for anyone. Check-in links are for people at the event.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="public-link-heading" className="space-y-3 rounded-xl border border-line bg-surface/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="public-link-heading" className="text-sm font-bold text-ink">Public event page</h3>
            <Badge tone={publicLive ? "ok" : "neutral"} dot pulse={publicLive}>{publicLive ? "Live" : "Not published"}</Badge>
          </div>
          <Input readOnly value={publicUrl} aria-label="Public event page URL" className="font-mono text-xs" />
          {!publicLive && <Notice tone="warn">Drafts are not public. This page goes live when you publish the event.</Notice>}
          <div className="flex flex-wrap gap-2">
            <CopyButton value={publicUrl} label="Copy link" />
            <ButtonLink variant="secondary" href={publicUrl} target="_blank" rel="noreferrer">
              <ExternalLink className="size-4" aria-hidden /> Open
            </ButtonLink>
            <ButtonLink variant="secondary" href={`/api/events/${eventId}/qr?for=page`} download={`page-${eventSlug}.png`} prefetch={false}>
              <Download className="size-4" aria-hidden /> Download QR
            </ButtonLink>
          </div>
        </section>

        <section aria-labelledby="checkin-link-heading" className="space-y-3 rounded-xl border border-line bg-brand-soft/35 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="checkin-link-heading" className="text-sm font-bold text-ink">{perDay ? "Check-in links (one per day)" : "Check-in link and QR code"}</h3>
            <Badge tone={attendanceOpen ? "ok" : "neutral"} dot pulse={attendanceOpen}>{attendanceOpen ? "Check-in open" : "Check-in closed"}</Badge>
          </div>

          {perDay ? (
            <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-white">
              {days.map((d) => {
                const url = d.attendanceToken ? attendanceUrl(d.attendanceToken) : null;
                return (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                    <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                      Day {d.dayNumber}
                      {d.label && <span className="font-normal text-muted">· {d.label}</span>}
                      {d.attendanceStatus === "OPEN" && <Badge tone="ok" pulse>Open</Badge>}
                    </span>
                    {url && (
                      <span className="flex flex-wrap gap-2">
                        <CopyButton value={url} label="Copy" />
                        <ButtonLink variant="secondary" href={`/api/events/${eventId}/qr?day=${d.id}`} download={`check-in-${eventSlug}-day-${d.dayNumber}.png`} prefetch={false}>
                          <Download className="size-4" aria-hidden /> Download QR
                        </ButtonLink>
                        <ButtonLink variant="secondary" href={`/organizer/events/${eventId}/checkin?day=${d.id}`}>
                          <Monitor className="size-4" aria-hidden /> Show
                        </ButtonLink>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <>
              <div className="flex items-start gap-4">
                <div className="shrink-0 rounded-xl border border-line bg-white p-1.5 shadow-xs">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/events/${eventId}/qr`}
                    alt="QR code for the check-in link"
                    width={104}
                    height={104}
                    className="rounded-lg"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <Input readOnly value={checkInUrl} aria-label="Check-in URL" className="font-mono text-xs" />
                  <p className="text-xs text-muted">Private to attendees. It is never shown on the public page.</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <CopyButton value={checkInUrl} label="Copy link" />
                <ButtonLink variant="secondary" href={checkInUrl} target="_blank" rel="noreferrer">
                  <ExternalLink className="size-4" aria-hidden /> Open
                </ButtonLink>
                <ButtonLink variant="secondary" href={`/api/events/${eventId}/qr`} download={`check-in-${eventSlug}.png`} prefetch={false}>
                  <Download className="size-4" aria-hidden /> Download QR
                </ButtonLink>
                <ButtonLink href={`/organizer/events/${eventId}/checkin`}>
                  <Monitor className="size-4" aria-hidden /> Show on screen
                </ButtonLink>
              </div>
            </>
          )}
        </section>
      </div>
    </Card>
  );
}
