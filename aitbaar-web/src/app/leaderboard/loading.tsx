import { PublicShell } from "@/components/public-shell";

export default function LeaderboardLoading() {
  return (
    <PublicShell width="max-w-5xl">
      <div className="animate-pulse">
        <div className="h-3 w-36 rounded bg-slate-200" />
        <div className="mt-3 h-8 w-80 max-w-full rounded bg-slate-200" />
        <div className="mt-2 h-4 w-[34rem] max-w-full rounded bg-slate-200" />
        <div className="mt-8 h-11 w-full rounded-lg bg-slate-200" />
        <div className="mt-5 overflow-hidden rounded-xl border border-line bg-white">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="flex gap-4 border-b border-line/70 px-5 py-5 last:border-0">
              <div className="size-8 rounded bg-slate-200" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/3 rounded bg-slate-200" />
                <div className="h-3 w-1/2 rounded bg-slate-100" />
              </div>
              <div className="h-7 w-24 rounded-full bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    </PublicShell>
  );
}
