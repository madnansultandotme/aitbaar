import { Award, BadgeCheck, Globe, IdCard, MapPin, Shield } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Badge, NewTabHint } from "@/components/ui";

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
    <div className="rounded-xl border border-line bg-white p-6 shadow-sm">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
        {/* Avatar */}
        <Avatar 
          name={profile.displayName} 
          image={profile.image} 
          size="xl"
          decorative={false}
          className="ring-2 ring-brand/10"
        />

        {/* Info */}
        <div className="flex-1 min-w-0">
          {/* Name and Verified Badge */}
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <h1 className="text-2xl font-bold tracking-tight text-ink">
              {profile.displayName}
            </h1>
            {profile.isVerified && (
              <Badge tone="ok" className="inline-flex items-center gap-1">
                <BadgeCheck className="size-3.5" aria-hidden />
                Verified Organizer
              </Badge>
            )}
          </div>

          {/* Roles */}
          {(profile.jobTitle || profile.secondaryRole) && (
            <div className="mb-3 space-y-0.5 text-sm text-muted">
              {profile.jobTitle && <p>{profile.jobTitle}</p>}
              {profile.secondaryRole && (
                <p className="flex items-center gap-1.5">
                  • {profile.secondaryRole}
                </p>
              )}
            </div>
          )}

          {/* Meta Info */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
            {profile.location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4 shrink-0" aria-hidden />
                {profile.location}
              </span>
            )}
            {profile.organizerId && (
              <span className="inline-flex items-center gap-1.5">
                <IdCard className="size-4 shrink-0" aria-hidden />
                Organizer ID: {profile.organizerId}
              </span>
            )}
            {profile.isVerified && (
              <span className="inline-flex items-center gap-1.5 font-medium text-green-700">
                <Shield className="size-4 shrink-0" aria-hidden />
                Verified Issuer
              </span>
            )}
          </div>

          {/* Website */}
          {profile.website && (
            <div className="mt-3">
              <a
                href={profile.website}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-brand underline hover:text-brand/80"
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
