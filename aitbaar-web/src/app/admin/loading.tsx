export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-label="Loading admin workspace" className="space-y-8">
      <div className="space-y-2">
        <div className="aitbaar-shimmer h-3 w-28 rounded" />
        <div className="aitbaar-shimmer h-8 w-56 max-w-full rounded-lg" />
        <div className="aitbaar-shimmer h-4 w-96 max-w-full rounded" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="rounded-xl border border-line bg-white p-5">
            <div className="aitbaar-shimmer h-3 w-20 rounded" />
            <div className="aitbaar-shimmer mt-3 h-8 w-16 rounded-md" />
          </div>
        ))}
      </div>
      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="aitbaar-shimmer h-11 border-b border-line" />
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 border-t border-line/70 px-4 py-4">
            <div className="aitbaar-shimmer h-4 w-1/3 rounded" />
            <div className="aitbaar-shimmer h-4 w-1/4 rounded" />
            <div className="aitbaar-shimmer ml-auto h-6 w-20 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
