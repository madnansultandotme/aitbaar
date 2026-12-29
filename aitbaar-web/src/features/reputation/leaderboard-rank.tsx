import Link from "next/link";
import { Avatar } from "@/components/avatar";

/**
 * Refined editorial rank indicator.
 * Restraints: no giant trophies, no fake rank-movement arrows.
 */
export function LeaderboardRank({ rank }: { rank: number }) {
  const isTopThree = rank >= 1 && rank <= 3;

  return (
    <span
      className={`inline-grid size-8 shrink-0 place-items-center rounded-lg border text-xs font-bold tabular-nums ${
        rank === 1
          ? "border-[#e2c98f] bg-gold-soft text-[#7c5d1d]"
          : rank === 2 || rank === 3
            ? "border-brand-border bg-brand-soft text-brand"
            : "border-transparent bg-surface text-muted"
      }`}
      aria-label={`Rank ${rank}`}
    >
      {isTopThree ? String(rank).padStart(2, "0") : rank}
    </span>
  );
}

export interface PodiumEntry {
  key: string;
  rank: number;
  title: string;
  subtitle: string;
  metric: string;
  metricLabel: string;
  href?: string;
  image?: string | null;
}

/**
 * Restrained architectural top-3 highlight for page 1 of the leaderboard.
 * Communicates distinction through calm proportion and typography instead of loud trophies.
 */
export function LeaderboardPodium({ entries }: { entries: PodiumEntry[] }) {
  if (entries.length === 0) return null;

  return (
    <section aria-label="Top recognized entries" className="mb-6 grid gap-3 sm:grid-cols-3">
      {entries.slice(0, 3).map((entry) => {
        const isFirst = entry.rank === 1;
        const inner = (
          <div
            className={`flex h-full flex-col justify-between rounded-xl border p-5 transition-[border-color,box-shadow] duration-200 ${
              isFirst
                ? "border-brand-border bg-gradient-to-b from-brand-soft/45 to-white hover:border-brand/50"
                : "border-line bg-white hover:border-brand/35"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={entry.title} image={entry.image} size="md" />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{entry.title}</p>
                  <p className="truncate text-xs text-muted">{entry.subtitle}</p>
                </div>
              </div>
              <LeaderboardRank rank={entry.rank} />
            </div>
            <div className="mt-5 flex items-baseline justify-between gap-2 border-t border-line/70 pt-3">
              <span className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
                {entry.metricLabel}
              </span>
              <span className="text-lg font-bold tabular-nums text-ink">{entry.metric}</span>
            </div>
          </div>
        );

        return entry.href ? (
          <Link key={entry.key} href={entry.href} className="block h-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand rounded-xl">
            {inner}
          </Link>
        ) : (
          <div key={entry.key} className="h-full">{inner}</div>
        );
      })}
    </section>
  );
}
