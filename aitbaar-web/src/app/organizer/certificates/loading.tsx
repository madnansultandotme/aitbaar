export default function OrganizerCertificatesLoading() {
  return (
    <div aria-busy="true" aria-label="Loading certificates" className="space-y-6">
      <div className="space-y-2">
        <div className="aitbaar-shimmer h-3 w-32 rounded" />
        <div className="aitbaar-shimmer h-8 w-48 rounded-lg" />
        <div className="aitbaar-shimmer h-4 w-96 max-w-full rounded" />
      </div>
      <div className="aitbaar-shimmer h-11 max-w-md rounded-lg" />
      <div className="overflow-hidden rounded-xl border border-line bg-white">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 border-t border-line/70 px-4 py-4 first:border-t-0">
            <div className="aitbaar-shimmer h-4 w-28 rounded" />
            <div className="flex-1 space-y-1.5">
              <div className="aitbaar-shimmer h-4 w-1/3 rounded" />
              <div className="aitbaar-shimmer h-3 w-1/2 rounded" />
            </div>
            <div className="aitbaar-shimmer h-6 w-20 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
