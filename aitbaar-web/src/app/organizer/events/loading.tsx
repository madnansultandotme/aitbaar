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
      <div className="aitbaar-shimmer h-14 w-full rounded-xl" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="overflow-hidden rounded-xl border border-line bg-white">
            <div className="aitbaar-shimmer aspect-[16/9] w-full border-b border-line" />
            <div className="space-y-3 p-4">
              <div className="aitbaar-shimmer h-5 w-3/4 rounded" />
              <div className="aitbaar-shimmer h-3.5 w-1/2 rounded" />
              <div className="aitbaar-shimmer h-2 w-full rounded-full" />
              <div className="aitbaar-shimmer h-9 w-full rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
