import { ExternalLink, Link2 } from "lucide-react";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { getEvent } from "@/server/services/event.service";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";
import { getRegistrationSetup } from "@/server/services/registration-settings.service";
import { eventPublicPath, eventPublicUrl } from "@/lib/qr";
import { PUBLIC_EVENT_STATUSES } from "@/lib/public-pages";
import { Badge, ButtonLink, Card, Input, Notice, ProgressBar } from "@/components/ui";
import { CopyButton } from "@/components/client";
import { RegistrationSettingsForm } from "@/features/registration/settings-form";
import { TicketTypes } from "@/features/registration/ticket-types";
import { QuestionsEditor } from "@/features/registration/questions-editor";

export const metadata = { title: "Registration" };

export default async function EventRegistrationPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const user = await requirePageEventAccess(eventId);
  const [event, setup, profile] = await Promise.all([getEvent(user, eventId), getRegistrationSetup(user, eventId), ensureOrganizerProfile(user)]);
  const publicLive = PUBLIC_EVENT_STATUSES.includes(event.status);
  const url = eventPublicUrl(profile.slug, event.slug);
  const { settings } = setup;
  const takingRegistrations = settings.enabled && publicLive;

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="grid grid-cols-2 divide-y divide-line sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="px-4 py-3.5">
            <p className="text-xs font-medium text-muted">Registration</p>
            <p className="mt-0.5 text-2xl font-bold text-ink">{settings.enabled ? "Open" : "Off"}</p>
            <p className="mt-0.5 text-[11px] text-muted">{settings.enabled ? "Register button shown" : "CSV import only"}</p>
          </div>
          <div className="px-4 py-3.5">
            <p className="text-xs font-medium text-muted">Going</p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums text-ink">
              {settings.capacity ? `${setup.going} / ${settings.capacity}` : setup.going}
            </p>
            <p className="mt-0.5 text-[11px] text-muted">
              {settings.capacity ? `${Math.min(100, Math.round((setup.going / settings.capacity) * 100))}% of capacity` : "No capacity limit"}
            </p>
          </div>
          <div className="px-4 py-3.5">
            <p className="text-xs font-medium text-muted">Ticket types</p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums text-ink">
              {setup.tickets.filter((t) => !t.hiddenAt).length}
            </p>
            <p className="mt-0.5 text-[11px] text-muted">Visible to guests</p>
          </div>
          <div className="px-4 py-3.5">
            <p className="text-xs font-medium text-muted">Questions</p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums text-ink">{setup.questions.length}</p>
            <p className="mt-0.5 text-[11px] text-muted">Shown on form</p>
          </div>
        </div>
        {settings.capacity && (
          <div className="border-t border-line bg-surface/40 px-4 py-2.5">
            <ProgressBar value={setup.going} max={settings.capacity} label="Registration capacity" />
          </div>
        )}
      </div>

      <Card className="p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Link2 className="size-4 text-brand" aria-hidden />
            <h2 className="text-base font-semibold text-ink">Registration link</h2>
          </div>
          <Badge tone={takingRegistrations ? "ok" : "neutral"} dot>
            {takingRegistrations ? "Taking registrations" : "Not taking registrations"}
          </Badge>
        </div>
        <p className="mb-3 text-sm text-muted">Guests register on the public event page. Share this link.</p>
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-64 flex-1">
            <Input readOnly value={url} aria-label="Public registration link" className="font-mono text-xs" />
          </div>
          <CopyButton value={url} label="Copy link" />
          {publicLive && (
            <ButtonLink variant="secondary" href={eventPublicPath(profile.slug, event.slug)} target="_blank" rel="noreferrer">
              <ExternalLink className="size-4" aria-hidden /> Open
            </ButtonLink>
          )}
        </div>
        {!publicLive && (
          <div className="mt-3">
            <Notice tone="warn">This event is a draft. Publish it on the Overview tab before guests can see the page and register.</Notice>
          </div>
        )}
      </Card>

      <Card className="p-5">
        <h2 className="mb-4 text-base font-semibold text-ink">Settings</h2>
        <RegistrationSettingsForm eventId={eventId} going={setup.going} settings={settings} />
      </Card>

      <Card className="p-5">
        <h2 className="mb-1 text-base font-semibold text-ink">Ticket types</h2>
        <p className="mb-4 text-sm text-muted">Each ticket can have its own capacity, sales window and approval setting.</p>
        <TicketTypes eventId={eventId} tickets={setup.tickets} />
      </Card>

      <Card className="p-5">
        <h2 className="mb-1 text-base font-semibold text-ink">Custom questions</h2>
        <p className="mb-4 text-sm text-muted">Asked on the registration form, in this order. Answers appear on the Participants tab and in the CSV export.</p>
        <QuestionsEditor eventId={eventId} questions={setup.questions} />
      </Card>
    </div>
  );
}
