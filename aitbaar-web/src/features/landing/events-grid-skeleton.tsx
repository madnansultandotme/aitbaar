export function EventsGridSkeleton() {
  return (
    <div>
      <div className="mb-6 h-8 w-48 animate-pulse rounded bg-line" />
      
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-line bg-white p-5">
            <div className="mb-4 aspect-video animate-pulse rounded-lg bg-surface" />
            <div className="space-y-3">
              <div className="h-6 w-3/4 animate-pulse rounded bg-line" />
              <div className="h-4 w-full animate-pulse rounded bg-line" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-line" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-line" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
