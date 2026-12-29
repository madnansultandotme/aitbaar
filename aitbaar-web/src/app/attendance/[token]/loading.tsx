import { PublicShell } from "@/components/public-shell";

export default function AttendanceLoading() {
  return (
    <PublicShell header="minimal" footer="minimal">
      <div aria-busy="true" aria-label="Loading check-in" className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="space-y-3 border-b border-line/70 bg-surface/40 p-6">
          <div className="aitbaar-shimmer h-6 w-28 rounded-full" />
          <div className="aitbaar-shimmer h-7 w-3/4 rounded-lg" />
          <div className="aitbaar-shimmer h-4 w-1/2 rounded" />
        </div>
        <div className="space-y-4 p-6">
          <div className="aitbaar-shimmer h-4 w-44 rounded" />
          <div className="aitbaar-shimmer h-12 w-full rounded-lg" />
          <div className="aitbaar-shimmer h-12 w-full rounded-lg" />
        </div>
      </div>
    </PublicShell>
  );
}
