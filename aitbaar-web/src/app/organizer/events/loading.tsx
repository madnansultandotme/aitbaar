export default function OrganizerEventsLoading() {
  return (
    <div aria-busy="true" aria-label="Loading events" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="aitbaar-shimmer h-3 w-32 rounded" />
          <div className="aitbaar-shimmer h-8 w-40 rounded-lg" />
          <div className="aitbaar-shimmer h-4 w-80 max-w-full rounded" />
        </div>
        <div className="aitbaar-shimmer h-11 w-28 rounded-lg" />
      </div>
      <div className="aitbaar-shimmer h-11 max-w-md rounded-lg" />
      <div className="overflow-hidden rounded-xl border border-line bg-white">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 border-t border-line/70 px-4 py-4 first:border-t-0">
            <div className="aitbaar-shimmer h-4 w-1/3 rounded" />
            <div className="aitbaar-shimmer h-4 w-24 rounded" />
            <div className="aitbaar-shimmer ml-auto h-6 w-24 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
