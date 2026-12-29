export default function EventDetailLoading() {
  return (
    <div aria-busy="true" aria-label="Loading event" className="space-y-6">
      <div className="aitbaar-shimmer h-20 w-full rounded-xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="rounded-xl border border-line bg-white p-5">
            <div className="aitbaar-shimmer h-3 w-20 rounded" />
            <div className="aitbaar-shimmer mt-3 h-8 w-14 rounded-md" />
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-line bg-white p-5 space-y-3">
        <div className="aitbaar-shimmer h-5 w-40 rounded" />
        <div className="aitbaar-shimmer h-2 w-full rounded-full" />
        <div className="aitbaar-shimmer h-4 w-56 rounded" />
      </div>
      <div className="rounded-xl border border-line bg-white p-5 space-y-3">
        <div className="aitbaar-shimmer h-5 w-44 rounded" />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="aitbaar-shimmer h-12 rounded-lg" />
          <div className="aitbaar-shimmer h-12 rounded-lg" />
        </div>
      </div>
    </div>
  );
}
