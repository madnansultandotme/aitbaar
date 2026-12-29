import { Award, Calendar, Shield, Users } from "lucide-react";
import { Badge } from "@/components/ui";

interface OrganizerStatsProps {
  stats: {
    publishedEvents: number;
    certificatesIssued: number;
    isActive: boolean;
    isTrusted: boolean;
    impactScore: number;
    completedImpactEvents: number;
    uniqueParticipantsReached: number;
    attendanceRate: number | null;
    eligibleRegistrations: number;
  };
}

export function OrganizerStats({ stats }: OrganizerStatsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* Published Events */}
      <div className="rounded-lg border border-line bg-white p-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-brand/10 p-2">
            <Calendar className="size-5 text-brand" aria-hidden />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-2xl font-bold text-ink">{stats.publishedEvents}</p>
            <p className="text-sm text-muted">Published Events</p>
            <p className="mt-1 text-xs text-muted-foreground">Public catalog</p>
          </div>
        </div>
      </div>

      {/* Certificates Issued */}
      <div className="rounded-lg border border-line bg-white p-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-green-100 p-2">
            <Award className="size-5 text-green-700" aria-hidden />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-2xl font-bold text-ink">{stats.certificatesIssued}+</p>
            <p className="text-sm text-muted">Certificates Issued</p>
            <p className="mt-1 text-xs text-muted-foreground">Cryptographically signed</p>
          </div>
        </div>
      </div>

      {/* Verified community impact */}
      <div className="rounded-lg border border-line bg-white p-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-brand/10 p-2">
            <Users className="size-5 text-brand" aria-hidden />
          </div>
          <div className="min-w-0">
            <p className="text-2xl font-bold text-ink">{stats.impactScore.toLocaleString()}</p>
            <p className="text-sm text-muted">Impact score</p>
            <p className="mt-1 text-xs text-muted-foreground">{stats.uniqueParticipantsReached} people reached across {stats.completedImpactEvents} completed events</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.attendanceRate === null
                ? "Attendance rate unavailable until a completed event has a saved roster"
                : `${Math.round(stats.attendanceRate * 100)}% verified attendance across ${stats.eligibleRegistrations} finalized places`}
            </p>
          </div>
        </div>
      </div>

      {/* Issuer Status */}
      <div className="rounded-lg border border-line bg-white p-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-green-100 p-2">
            <Shield className="size-5 text-green-700" aria-hidden />
          </div>
          <div className="flex-1 min-w-0">
            <div className="mb-1">
              <Badge 
                tone={stats.isTrusted ? "ok" : stats.isActive ? "brand" : "neutral"}
              >
                {stats.isTrusted ? "Active • Trusted" : stats.isActive ? "Active" : "Inactive"}
              </Badge>
            </div>
            <p className="text-sm text-muted">Issuer status</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.isTrusted ? "Verified & active" : stats.isActive ? "Currently active" : "No recent activity"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
