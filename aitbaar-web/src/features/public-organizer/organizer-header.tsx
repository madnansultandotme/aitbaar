import { Globe, IdCard, MapPin, ShieldCheck } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { NewTabHint } from "@/components/ui";
import { StatusIndicator } from "@/components/visual";

interface OrganizerHeaderProps {
  profile: {
    displayName: string;
    image: string | null;
    location: string | null;
    website: string | null;
    jobTitle: string | null;
    secondaryRole: string | null;
    organizerId: string | null;
    isVerified: boolean;
  };
}

export function OrganizerHeader({ profile }: OrganizerHeaderProps) {
  return (
    <div className="rounded-2xl border border-line bg-white p-6 aitbaar-card-shadow sm:p-7">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
        <Avatar
          name={profile.displayName}
          image={profile.image}
          size="xl"
          decorative={false}
          className="ring-2 ring-brand/15"
        />

        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {profile.displayName}
            </h1>
            {profile.isVerified && (
              <StatusIndicator tone="verified" label="Verified Organizer" />
            )}
          </div>

          {(profile.jobTitle || profile.secondaryRole) && (
            <div className="mb-3 space-y-0.5 text-sm text-muted">
              {profile.jobTitle && <p className="font-medium text-ink/85">{profile.jobTitle}</p>}
              {profile.secondaryRole && <p>{profile.secondaryRole}</p>}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
            {profile.location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4 shrink-0 text-slate-400" aria-hidden />
                {profile.location}
              </span>
            )}
            {profile.organizerId && (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs">
                <IdCard className="size-4 shrink-0 text-slate-400" aria-hidden />
                {profile.organizerId}
              </span>
            )}
            {profile.isVerified && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ok">
                <ShieldCheck className="size-4 shrink-0" aria-hidden />
                Verified Issuer
              </span>
            )}
          </div>

          {profile.website && (
            <div className="mt-4">
              <a
                href={profile.website}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand underline transition-colors hover:text-brand-hover"
              >
                <Globe className="size-4" aria-hidden />
                {new URL(profile.website).host}
                <NewTabHint />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
