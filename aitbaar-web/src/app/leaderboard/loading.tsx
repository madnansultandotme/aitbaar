import { PublicShell } from "@/components/public-shell";

export default function LeaderboardLoading() {
  return (
    <PublicShell width="max-w-5xl">
      <div aria-busy="true" aria-label="Loading leaderboard">
        <div className="aitbaar-shimmer h-3 w-36 rounded" />
        <div className="aitbaar-shimmer mt-3 h-8 w-80 max-w-full rounded-lg" />
        <div className="aitbaar-shimmer mt-2 h-4 w-[34rem] max-w-full rounded" />
        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="aitbaar-shimmer h-28 rounded-xl border border-line" />
          ))}
        </div>
        <div className="mt-5 overflow-hidden rounded-xl border border-line bg-white">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="flex items-center gap-4 border-b border-line/70 px-5 py-5 last:border-0">
              <div className="aitbaar-shimmer size-8 rounded-lg" />
              <div className="flex-1 space-y-2">
                <div className="aitbaar-shimmer h-4 w-1/3 rounded" />
                <div className="aitbaar-shimmer h-3 w-1/2 rounded" />
              </div>
              <div className="aitbaar-shimmer h-7 w-24 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </PublicShell>
  );
}
