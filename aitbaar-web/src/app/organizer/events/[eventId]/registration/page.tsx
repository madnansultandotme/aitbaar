import { ExternalLink } from "lucide-react";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { getEvent } from "@/server/services/event.service";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";
import { getRegistrationSetup } from "@/server/services/registration-settings.service";
import { eventPublicPath, eventPublicUrl } from "@/lib/qr";
import { PUBLIC_EVENT_STATUSES } from "@/lib/public-pages";
import { Badge, ButtonLink, Card, Notice, StatCard } from "@/components/ui";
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

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Registration" value={settings.enabled ? "Open" : "Off"} hint={settings.enabled ? "Register button is shown" : "Only CSV import"} />
        <StatCard label="Going" value={settings.capacity ? `${setup.going} / ${settings.capacity}` : setup.going} hint={settings.capacity ? "Event capacity" : "No capacity limit"} />
        <StatCard label="Ticket types" value={setup.tickets.filter((t) => !t.hiddenAt).length} hint="Visible to guests" />
        <StatCard label="Custom questions" value={setup.questions.length} />
      </div>

      <Card className="p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Registration link</h2>
          <Badge tone={settings.enabled && publicLive ? "ok" : "neutral"}>{settings.enabled && publicLive ? "Taking registrations" : "Not taking registrations"}</Badge>
        </div>
        <p className="mb-3 text-sm text-muted">Guests register on the public event page. Share this link.</p>
        <div className="flex flex-wrap items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded-md border border-line bg-surface px-3 py-2 text-sm">{url}</code>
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
        <h2 className="mb-4 text-base font-semibold">Settings</h2>
        <RegistrationSettingsForm eventId={eventId} going={setup.going} settings={settings} />
      </Card>

      <Card className="p-5">
        <h2 className="mb-1 text-base font-semibold">Ticket types</h2>
        <p className="mb-4 text-sm text-muted">Each ticket can have its own capacity, sales window and approval setting.</p>
        <TicketTypes eventId={eventId} tickets={setup.tickets} />
      </Card>

      <Card className="p-5">
        <h2 className="mb-1 text-base font-semibold">Custom questions</h2>
        <p className="mb-4 text-sm text-muted">Asked on the registration form, in this order. Answers appear on the Participants tab and in the CSV export.</p>
        <QuestionsEditor eventId={eventId} questions={setup.questions} />
      </Card>
    </div>
  );
}
