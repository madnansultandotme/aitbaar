export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading certificate templates" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="aitbaar-shimmer h-3.5 w-32 rounded" />
          <div className="aitbaar-shimmer h-8 w-56 rounded-lg" />
          <div className="aitbaar-shimmer h-4 w-80 max-w-full rounded" />
        </div>
        <div className="aitbaar-shimmer h-11 w-36 rounded-lg" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-xl border border-line bg-white">
            <div className="aitbaar-shimmer aspect-[4/3] w-full border-b border-line" />
            <div className="space-y-3 p-4">
              <div className="aitbaar-shimmer h-5 w-2/3 rounded" />
              <div className="flex items-center justify-between gap-2">
                <div className="aitbaar-shimmer h-5 w-20 rounded-full" />
                <div className="aitbaar-shimmer h-3.5 w-28 rounded" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
