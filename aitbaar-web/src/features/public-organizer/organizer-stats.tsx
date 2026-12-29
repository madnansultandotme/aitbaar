import { Award, Calendar, ShieldCheck, Users } from "lucide-react";
import { ImpactMetric, StatusIndicator } from "@/components/visual";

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
      <ImpactMetric
        label="Published events"
        value={stats.publishedEvents}
        hint="Public catalog"
        icon={<Calendar />}
      />
      <ImpactMetric
        label="Certificates issued"
        value={stats.certificatesIssued}
        suffix="+"
        hint="Issued & verifiable"
        icon={<Award />}
      />
      <ImpactMetric
        label="Impact score"
        value={stats.impactScore}
        hint={
          stats.attendanceRate === null
            ? `${stats.uniqueParticipantsReached} reached across ${stats.completedImpactEvents} completed events`
            : `${Math.round(stats.attendanceRate * 100)}% attendance across ${stats.eligibleRegistrations} tracked places`
        }
        icon={<Users />}
      />
      <div className="flex flex-col justify-between rounded-xl border border-line bg-white p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">Issuer status</p>
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand" aria-hidden="true">
            <ShieldCheck className="size-4" />
          </span>
        </div>
        <div className="mt-3">
          <StatusIndicator
            tone={stats.isTrusted ? "verified" : stats.isActive ? "eligible" : "closed"}
            label={stats.isTrusted ? "Active · Trusted" : stats.isActive ? "Active" : "Inactive"}
          />
          <p className="mt-2 text-xs leading-5 text-muted">
            {stats.isTrusted
              ? "Verified & active host"
              : stats.isActive
                ? "Currently hosting events"
                : "No recent event activity"}
          </p>
        </div>
      </div>
    </div>
  );
}
