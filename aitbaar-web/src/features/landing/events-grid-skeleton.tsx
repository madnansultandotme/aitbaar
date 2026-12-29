export function EventsGridSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading upcoming events">
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="overflow-hidden rounded-xl border border-line bg-white"
          >
            <div className="aspect-[16/10] w-full aitbaar-shimmer" />
            <div className="space-y-3 p-5">
              <div className="h-5 w-24 rounded-full aitbaar-shimmer" />
              <div className="h-5 w-4/5 rounded aitbaar-shimmer" />
              <div className="h-4 w-full rounded aitbaar-shimmer" />
              <div className="space-y-2 pt-3">
                <div className="h-3.5 w-2/3 rounded aitbaar-shimmer" />
                <div className="h-3.5 w-1/2 rounded aitbaar-shimmer" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
