import {
  Award,
  Building2,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Compass,
  Footprints,
  GitBranch,
  Handshake,
  Landmark,
  Medal,
  Network,
  Repeat2,
  Sparkles,
  Users,
  UsersRound,
} from "lucide-react";
import type { AchievementTier } from "@/lib/reputation/scoring";

const icons = {
  award: Award,
  building: Building2,
  "calendar-check": CalendarCheck,
  "calendar-days": CalendarDays,
  "check-circle": CheckCircle2,
  clock: Clock3,
  compass: Compass,
  footprints: Footprints,
  "git-branch": GitBranch,
  handshake: Handshake,
  landmark: Landmark,
  medal: Medal,
  network: Network,
  repeat: Repeat2,
  sparkles: Sparkles,
  users: Users,
  "users-round": UsersRound,
} as const;

const tierLabels: Record<AchievementTier, string> = {
  FOUNDATION: "Foundation",
  COMMUNITY: "Community",
  DISTINCTION: "Distinction",
  LEGACY: "Legacy",
};

export interface AchievementDisplay {
  key: string;
  name: string;
  description: string;
  tier: AchievementTier;
  icon: string;
  unlockedAt?: Date | null;
}

export function AchievementBadge({ achievement, unlocked = true }: { achievement: AchievementDisplay; unlocked?: boolean }) {
  const Icon = icons[achievement.icon as keyof typeof icons] ?? Award;
  const earned = achievement.unlockedAt
    ? ` Earned ${new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(achievement.unlockedAt)}.`
    : "";
  return (
    <span
      className={`inline-flex max-w-full items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${unlocked ? "border-brand-border bg-brand-soft text-ink" : "border-line bg-surface text-muted"}`}
      title={`${achievement.description}${earned}`}
      aria-label={`${achievement.name}, ${tierLabels[achievement.tier]} tier. ${achievement.description}${earned}`}
    >
      <Icon className="size-3.5 shrink-0 text-brand" aria-hidden />
      <span className="truncate">{achievement.name}</span>
    </span>
  );
}

export function AchievementList({
  achievements,
  emptyText = "Keep participating to earn your first community recognition.",
}: {
  achievements: AchievementDisplay[];
  emptyText?: string;
}) {
  if (!achievements.length) return <p className="text-sm text-muted">{emptyText}</p>;
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Earned achievements">
      {achievements.map((achievement) => (
        <li key={achievement.key}><AchievementBadge achievement={achievement} /></li>
      ))}
    </ul>
  );
}
