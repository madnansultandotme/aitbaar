import { PublicShell } from "@/components/public-shell";

export default function CertificatesLoading() {
  return (
    <PublicShell>
      <div aria-busy="true" aria-label="Loading your certificates" className="space-y-6">
        <div className="space-y-2">
          <div className="aitbaar-shimmer h-3 w-28 rounded" />
          <div className="aitbaar-shimmer h-8 w-56 rounded-lg" />
          <div className="aitbaar-shimmer h-4 w-80 max-w-full rounded" />
        </div>
        {Array.from({ length: 2 }, (_, i) => (
          <div key={i} className="overflow-hidden rounded-xl border border-line bg-white">
            <div className="space-y-4 border-b border-line/70 bg-surface/40 p-5">
              <div className="aitbaar-shimmer h-6 w-2/3 rounded-md" />
              <div className="aitbaar-shimmer h-4 w-44 rounded" />
              <div className="aitbaar-shimmer h-8 w-full rounded-lg" />
            </div>
            <div className="space-y-3 p-5">
              <div className="aitbaar-shimmer h-4 w-3/4 rounded" />
              <div className="aitbaar-shimmer h-11 w-44 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </PublicShell>
  );
}
