import Link from "next/link";
import type { Metadata } from "next";
import { Award, CalendarDays, UsersRound } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { PublicShell } from "@/components/public-shell";
import { Badge, Button, Card, Input, PageHeader } from "@/components/ui";
import { EmptyStateIllustration } from "@/components/visual";
import { AchievementList } from "@/features/reputation/achievement-badge";
import { LeaderboardPodium, LeaderboardRank, type PodiumEntry } from "@/features/reputation/leaderboard-rank";
import {
  getEventLeaderboard,
  getOrganizerLeaderboard,
  getParticipantLeaderboard,
  type LeaderboardPeriod,
  type LeaderboardTab,
} from "@/server/services/reputation.service";

export const metadata: Metadata = {
  title: "Community leaderboard",
  description: "Recognizing verified participation and meaningful community impact on Aitbaar.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const periods: Array<{ key: LeaderboardPeriod; label: string }> = [
  { key: "all", label: "All time" },
  { key: "year", label: "This year" },
  { key: "month", label: "This month" },
];
const tabs: Array<{ key: LeaderboardTab; label: string }> = [
  { key: "participants", label: "Participants" },
  { key: "organizers", label: "Organizers" },
  { key: "events", label: "Events" },
];

function single(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function pageHref(tab: LeaderboardTab, period: LeaderboardPeriod, page: number, search: string) {
  const query = new URLSearchParams({ tab, period, page: String(page) });
  if (search) query.set("q", search);
  return `/leaderboard?${query.toString()}`;
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

export default async function LeaderboardPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const maybeTab = single(params.tab);
  const maybePeriod = single(params.period);
  const tab: LeaderboardTab = maybeTab === "organizers" || maybeTab === "events" ? maybeTab : "participants";
  const period: LeaderboardPeriod = maybePeriod === "year" || maybePeriod === "month" ? maybePeriod : "all";
  const page = Number(single(params.page) ?? "1");
  const search = (single(params.q) ?? "").trim().slice(0, 80);

  const participants = tab === "participants" ? await getParticipantLeaderboard({ period, page, search }) : null;
  const organizers = tab === "organizers" ? await getOrganizerLeaderboard({ period, page, search }) : null;
  const events = tab === "events" ? await getEventLeaderboard({ period, page, search }) : null;
  const data = participants ?? organizers ?? events!;
  const hasResults = (participants?.items.length ?? organizers?.items.length ?? events?.items.length ?? 0) > 0;
  const pageCount = Math.max(1, Math.ceil(data.total / data.pageSize));

  // Show calm top-3 podium only on unfiltered page 1 with real results
  const showPodium = data.page === 1 && !search && hasResults;
  const podiumEntries: PodiumEntry[] = showPodium
    ? participants
      ? participants.items.slice(0, 3).map((item) => ({
          key: `p-${item.rank}-${item.displayName}`,
          rank: item.rank,
          title: item.displayName,
          subtitle: `${item.eventsAttended} ${item.eventsAttended === 1 ? "event" : "events"} · ${item.organizerCount} ${item.organizerCount === 1 ? "community" : "communities"}`,
          metric: item.score.toLocaleString(),
          metricLabel: "Points",
        }))
      : organizers
        ? organizers.items.slice(0, 3).map((item) => ({
            key: `o-${item.slug}`,
            rank: item.rank,
            title: item.displayName,
            subtitle: `${item.qualifyingEvents} completed · ${item.uniqueParticipants} attendees`,
            metric: item.score.toLocaleString(),
            metricLabel: "Impact",
            href: `/o/${item.slug}`,
            image: item.image,
          }))
        : events
          ? events.items.slice(0, 3).map((item) => ({
              key: `e-${item.eventId}`,
              rank: item.rank,
              title: item.eventName,
              subtitle: `Hosted by ${item.organizerName}`,
              metric: item.attendeeCount.toLocaleString(),
              metricLabel: "Attendees",
              href: `/o/${item.organizerSlug}/${item.eventSlug}`,
            }))
          : []
    : [];

  return (
    <PublicShell width="max-w-5xl">
      <PageHeader
        eyebrow="Aitbaar Community"
        title="Recognition earned through participation"
        description="Rankings reflect verified attendance and sustained community impact—not registrations, downloads, or activity for its own sake."
        actions={
          <Link
            href="/#upcoming-events"
            className="inline-flex min-h-11 items-center rounded-lg border border-line bg-white px-4 text-sm font-semibold text-ink transition-colors hover:border-brand/35 hover:bg-surface"
          >
            Explore events
          </Link>
        }
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-line">
        <nav aria-label="Leaderboard categories" className="flex gap-1 overflow-x-auto">
          {tabs.map((item) => (
            <Link
              key={item.key}
              href={pageHref(item.key, period, 1, search)}
              aria-current={tab === item.key ? "page" : undefined}
              className="min-h-11 shrink-0 border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted transition-colors hover:text-ink aria-[current=page]:border-brand aria-[current=page]:font-semibold aria-[current=page]:text-brand"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <nav aria-label="Leaderboard date range" className="flex gap-1 pb-2 sm:pb-0">
          {periods.map((item) => (
            <Link
              key={item.key}
              href={pageHref(tab, item.key, 1, search)}
              aria-current={period === item.key ? "page" : undefined}
              className="min-h-9 rounded-full px-3 py-2 text-xs font-semibold text-muted transition-colors hover:bg-white hover:text-ink aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>

      <form method="get" className="mb-6 flex gap-2">
        <input type="hidden" name="tab" value={tab} />
        <input type="hidden" name="period" value={period} />
        <Input
          name="q"
          defaultValue={search}
          maxLength={80}
          placeholder={tab === "events" ? "Search events or organizers" : `Search ${tab}`}
          aria-label={tab === "events" ? "Search events or organizers" : `Search ${tab}`}
        />
        <Button type="submit" variant="secondary">Search</Button>
      </form>

      {!hasResults ? (
        <div className="rounded-xl border border-dashed border-line bg-white px-6 py-12 text-center sm:px-10">
          <EmptyStateIllustration variant="leaderboard" />
          <h2 className="mt-4 text-lg font-semibold text-ink">
            {data.total > 0
              ? "No entries on this page"
              : search
                ? "No matches found"
                : "Community recognition is earned through participation"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
            {data.total > 0
              ? "This page is outside the current result range. Return to the previous page."
              : search
                ? "Try a different search, or clear the search to browse the full list."
                : tab === "participants"
                  ? "Participants appear here after verified attendance when they choose to make their profile public."
                  : tab === "organizers"
                    ? "Organizer rankings include completed public events with real, verified attendance."
                    : "Top events are based on verified attendance at completed public events."}
          </p>
          <div className="mt-5 flex justify-center">
            {data.total > 0 && data.page > 1 ? (
              <Link href={pageHref(tab, period, data.page - 1, search)} className="text-sm font-semibold text-brand underline">
                Previous page
              </Link>
            ) : tab === "participants" ? (
              <Link href="/certificates" className="text-sm font-semibold text-brand underline">
                Manage participant privacy
              </Link>
            ) : (
              <Link href="/#upcoming-events" className="text-sm font-semibold text-brand underline">
                Browse events
              </Link>
            )}
          </div>
        </div>
      ) : (
        <>
          {showPodium && <LeaderboardPodium entries={podiumEntries} />}

          <div className="overflow-hidden rounded-xl border border-line bg-white aitbaar-card-shadow">
            <div className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-3 border-b border-line bg-surface/80 px-4 py-3 text-xs font-semibold tracking-wider text-muted uppercase sm:grid-cols-[4rem_minmax(0,1fr)_auto] sm:px-5">
              <span>Rank</span>
              <span>{tab === "participants" ? "Participant" : tab === "organizers" ? "Organizer" : "Event"}</span>
              <span className="hidden sm:block">Verified impact</span>
            </div>
            <ol>
              {participants?.items.map((item) => (
                <li
                  key={`${item.rank}-${item.displayName}`}
                  className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-3 border-b border-line/70 px-4 py-4 transition-colors last:border-0 hover:bg-surface/50 sm:grid-cols-[4rem_minmax(0,1fr)_auto] sm:items-center sm:px-5"
                >
                  <div className="pt-0.5 sm:pt-0">
                    <LeaderboardRank rank={item.rank} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{item.displayName}</p>
                    <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                      <span>{item.eventsAttended} {item.eventsAttended === 1 ? "event" : "events"} attended</span>
                      <span>{item.organizerCount} {item.organizerCount === 1 ? "community" : "communities"}</span>
                      {item.categoryCount > 0 && <span>{item.categoryCount} event categories</span>}
                      {item.attendanceRate !== null && (
                        <span>Lifetime reliability: {Math.round(item.attendanceRate * 100)}% across {item.eligibleEvents} finalized events</span>
                      )}
                    </p>
                    <div className="mt-3">
                      <AchievementList achievements={item.achievements.slice(0, 4)} emptyText="Verified participation" />
                    </div>
                  </div>
                  <div className="col-start-2 mt-3 flex items-center gap-2 sm:col-start-auto sm:mt-0 sm:justify-self-end">
                    <Badge tone="brand">
                      <Award className="size-3.5" aria-hidden />
                      {item.score.toLocaleString()} points
                    </Badge>
                  </div>
                </li>
              ))}
              {organizers?.items.map((item) => (
                <li
                  key={item.slug}
                  className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-3 border-b border-line/70 px-4 py-4 transition-colors last:border-0 hover:bg-surface/50 sm:grid-cols-[4rem_minmax(0,1fr)_auto] sm:items-center sm:px-5"
                >
                  <div className="pt-0.5 sm:pt-0">
                    <LeaderboardRank rank={item.rank} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={item.displayName} image={item.image} size="sm" />
                      <Link href={`/o/${item.slug}`} className="truncate font-semibold text-ink transition-colors hover:text-brand">
                        {item.displayName}
                      </Link>
                    </div>
                    <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                      <span>{item.qualifyingEvents} completed events</span>
                      <span>{item.uniqueParticipants} unique attendees</span>
                      <span>{item.attendeeVisits} verified visits</span>
                      {item.attendanceRate !== null
                        ? <span>{Math.round(item.attendanceRate * 100)}% attendance in {item.eligibleRegistrations} tracked places</span>
                        : <span>Attendance rate unavailable for events without a saved completion roster</span>}
                    </p>
                    <div className="mt-3">
                      <AchievementList achievements={item.achievements.slice(0, 4)} emptyText="Verified community impact" />
                    </div>
                  </div>
                  <div className="col-start-2 mt-3 flex items-center gap-2 sm:col-start-auto sm:mt-0 sm:justify-self-end">
                    <Badge tone="brand">
                      <Award className="size-3.5" aria-hidden />
                      {item.score.toLocaleString()} impact
                    </Badge>
                  </div>
                </li>
              ))}
              {events?.items.map((item) => (
                <li
                  key={item.eventId}
                  className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-3 border-b border-line/70 px-4 py-4 transition-colors last:border-0 hover:bg-surface/50 sm:grid-cols-[4rem_minmax(0,1fr)_auto] sm:items-center sm:px-5"
                >
                  <div className="pt-0.5 sm:pt-0">
                    <LeaderboardRank rank={item.rank} />
                  </div>
                  <div className="min-w-0">
                    <Link href={`/o/${item.organizerSlug}/${item.eventSlug}`} className="font-semibold text-ink transition-colors hover:text-brand">
                      {item.eventName}
                    </Link>
                    <p className="mt-1 text-xs text-muted">
                      Hosted by <Link href={`/o/${item.organizerSlug}`} className="underline hover:text-brand">{item.organizerName}</Link> · {formatDate(item.eventDate)}
                    </p>
                  </div>
                  <div className="col-start-2 mt-3 sm:col-start-auto sm:mt-0 sm:justify-self-end">
                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      <Badge tone="neutral">
                        <UsersRound className="size-3.5" aria-hidden />
                        {item.attendeeCount} verified attendees
                      </Badge>
                      {item.attendanceRate !== null
                        ? <Badge tone="neutral">{Math.round(item.attendanceRate * 100)}% of {item.eligibleRegistrations} tracked places</Badge>
                        : <span className="text-xs text-muted">Rate unavailable</span>}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              {data.total.toLocaleString()} {data.total === 1 ? "result" : "results"} · page {data.page} of {pageCount}
            </p>
            <div className="flex gap-2">
              {data.page > 1 && (
                <Link href={pageHref(tab, period, data.page - 1, search)} className="inline-flex min-h-10 items-center rounded-lg border border-line bg-white px-3 text-sm font-medium transition-colors hover:bg-surface">
                  Previous
                </Link>
              )}
              {data.page < pageCount && (
                <Link href={pageHref(tab, period, data.page + 1, search)} className="inline-flex min-h-10 items-center rounded-lg border border-line bg-white px-3 text-sm font-medium transition-colors hover:bg-surface">
                  Next
                </Link>
              )}
            </div>
          </div>
        </>
      )}

      <Card className="mt-8 flex items-start gap-3 bg-surface/60 p-4 sm:p-5">
        <CalendarDays className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
        <p className="text-xs leading-5 text-muted sm:text-sm sm:leading-6">
          Only verified present attendance counts; multi-day check-ins count once per event. Participant scores and counts use check-in dates in the selected period; organizer and event scores and counts use completion dates (scheduled dates for legacy events). Achievement badges and participant attendance reliability are lifetime measures, regardless of the selected period. Organizer badges are also lifetime. Reliability is shown only where a confirmed roster was saved at completion; historical events without that snapshot are not treated as zero-attendance events.
        </p>
      </Card>
    </PublicShell>
  );
}
