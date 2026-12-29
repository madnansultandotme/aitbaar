export default function EventDetailLoading() {
  return (
    <div aria-busy="true" aria-label="Loading event" className="space-y-6">
      <div className="space-y-2.5">
        <div className="aitbaar-shimmer h-14 w-full rounded-xl" />
        <div className="aitbaar-shimmer h-10 w-full rounded-lg" />
      </div>
      <div className="grid gap-5 lg:grid-cols-5">
        <div className="space-y-3.5 rounded-xl border border-line bg-white p-5 lg:col-span-3">
          <div className="aitbaar-shimmer h-4 w-28 rounded" />
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="space-y-1.5">
              <div className="flex justify-between">
                <div className="aitbaar-shimmer h-3 w-20 rounded" />
                <div className="aitbaar-shimmer h-3 w-24 rounded" />
              </div>
              <div className="aitbaar-shimmer h-2 w-full rounded-full" />
            </div>
          ))}
        </div>
        <div className="space-y-3 rounded-xl border border-line bg-white p-5 lg:col-span-2">
          <div className="aitbaar-shimmer h-4 w-24 rounded" />
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex items-center justify-between py-2">
              <div className="aitbaar-shimmer h-4 w-32 rounded" />
              <div className="aitbaar-shimmer h-5 w-16 rounded-full" />
            </div>
          ))}
        </div>
      </div>
      <div className="aitbaar-shimmer h-12 w-full rounded-xl" />
      <div className="aitbaar-shimmer h-12 w-full rounded-xl" />
    </div>
  );
}
