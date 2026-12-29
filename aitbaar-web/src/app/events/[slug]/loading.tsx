import { PublicShell } from "@/components/public-shell";

export default function PublicEventLoading() {
  return (
    <PublicShell width="max-w-5xl">
      <div aria-busy="true" aria-label="Loading event details" className="space-y-6">
        <div className="overflow-hidden rounded-2xl border border-line bg-white">
          <div className="aitbaar-shimmer aspect-[21/9] w-full" />
          <div className="space-y-3 p-6">
            <div className="aitbaar-shimmer h-5 w-28 rounded-full" />
            <div className="aitbaar-shimmer h-9 w-2/3 rounded-lg" />
            <div className="aitbaar-shimmer h-4 w-1/2 rounded" />
          </div>
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div className="rounded-xl border border-line bg-white p-6 space-y-3">
              <div className="aitbaar-shimmer h-5 w-36 rounded" />
              <div className="aitbaar-shimmer h-4 w-full rounded" />
              <div className="aitbaar-shimmer h-4 w-5/6 rounded" />
            </div>
          </div>
          <div className="rounded-xl border border-line bg-white p-6 space-y-4">
            <div className="aitbaar-shimmer h-6 w-32 rounded" />
            <div className="aitbaar-shimmer h-11 w-full rounded-lg" />
          </div>
        </div>
      </div>
    </PublicShell>
  );
}
