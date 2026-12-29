import { BarChart3, ExternalLink, Globe } from "lucide-react";
import { requirePageOrganizer } from "@/lib/auth/authorization";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";
import { getAppUrl, organizerPath, organizerUrl } from "@/lib/qr";
import { ButtonLink, Card, Input, PageHeader } from "@/components/ui";
import { CopyButton } from "@/components/client";
import { ProfileForm } from "@/features/organizer/profile-form";

export const metadata = { title: "Public page" };

export default async function OrganizerProfilePage() {
  const user = await requirePageOrganizer();
  const profile = await ensureOrganizerProfile(user);
  const url = organizerUrl(profile.slug);
  return (
    <>
      <PageHeader
        eyebrow="Organizer workspace"
        title="Public page"
        description="This is your organizer page. It lists your published events and is open to anyone with the link."
        actions={
          <>
            <ButtonLink variant="secondary" href="/leaderboard?tab=organizers">
              <BarChart3 className="size-4" aria-hidden /> Leaderboard
            </ButtonLink>
            <ButtonLink variant="secondary" href={organizerPath(profile.slug)} target="_blank" rel="noreferrer">
              <ExternalLink className="size-4" aria-hidden /> View page
            </ButtonLink>
          </>
        }
      />
      <Card className="mb-8 p-5">
        <div className="mb-3 flex items-center gap-2">
          <Globe className="size-4 text-brand" aria-hidden />
          <p className="text-sm font-semibold text-ink">Share your page</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-64 flex-1">
            <Input readOnly value={url} aria-label="Your public page URL" className="font-mono text-xs" />
          </div>
          <CopyButton value={url} label="Copy link" />
        </div>
      </Card>
      <ProfileForm
        origin={getAppUrl()}
        initial={{
          displayName: profile.displayName,
          slug: profile.slug,
          bio: profile.bio ?? "",
          website: profile.website ?? "",
          location: profile.location ?? "",
        }}
      />
    </>
  );
}
