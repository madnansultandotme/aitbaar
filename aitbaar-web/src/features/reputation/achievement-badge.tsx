import { Check, Lock } from "lucide-react";
import {
  ACHIEVEMENTS,
  type AchievementScope,
  type AchievementTier,
} from "@/lib/reputation/scoring";
import { AchievementEmblem } from "@/components/visual";

const tierLabels: Record<AchievementTier, string> = {
  FOUNDATION: "Foundation",
  COMMUNITY: "Community",
  DISTINCTION: "Distinction",
  LEGACY: "Legacy",
};

const tierBadgeStyles: Record<AchievementTier, string> = {
  FOUNDATION: "border-line bg-surface text-muted",
  COMMUNITY: "border-brand-border bg-brand-soft text-brand",
  DISTINCTION: "border-[#e5d5b0] bg-gold-soft text-[#7c5d1d]",
  LEGACY: "border-brand bg-brand text-white",
};

export interface AchievementDisplay {
  key: string;
  name: string;
  description: string;
  tier: AchievementTier;
  icon: string;
  unlockedAt?: Date | null;
}

export function AchievementBadge({
  achievement,
  unlocked = true,
}: {
  achievement: AchievementDisplay;
  unlocked?: boolean;
}) {
  const earned = achievement.unlockedAt
    ? ` Earned ${new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(achievement.unlockedAt)}.`
    : "";

  return (
    <span
      className={`inline-flex max-w-full items-center gap-1.5 rounded-full border py-1 pl-1 pr-3 text-xs font-medium transition-colors ${
        unlocked
          ? "border-brand-border/80 bg-white text-ink hover:border-brand/40"
          : "border-line bg-surface text-muted opacity-80"
      }`}
      title={`${achievement.description}${earned}`}
      aria-label={`${achievement.name}, ${tierLabels[achievement.tier]} tier. ${achievement.description}${earned}`}
    >
      <AchievementEmblem
        iconKey={achievement.icon}
        tier={achievement.tier}
        unlocked={unlocked}
        size="xs"
      />
      <span className="truncate">{achievement.name}</span>
    </span>
  );
}

export function AchievementCard({
  achievement,
  unlocked = true,
}: {
  achievement: AchievementDisplay;
  unlocked?: boolean;
}) {
  const earnedDate = achievement.unlockedAt
    ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(achievement.unlockedAt)
    : null;

  return (
    <article
      className={`flex h-full flex-col rounded-xl border p-4 transition-[border-color,background-color] duration-200 ${
        unlocked
          ? "border-brand-border/70 bg-white hover:border-brand/40"
          : "border-dashed border-line bg-surface/65"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <AchievementEmblem
          iconKey={achievement.icon}
          tier={achievement.tier}
          unlocked={unlocked}
          size="md"
        />
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-[0.06em] uppercase ${
            unlocked ? tierBadgeStyles[achievement.tier] : "border-line bg-white text-muted"
          }`}
        >
          {unlocked ? (
            <>
              <Check className="size-3" aria-hidden="true" />
              {tierLabels[achievement.tier]}
            </>
          ) : (
            <>
              <Lock className="size-2.5" aria-hidden="true" />
              Locked
            </>
          )}
        </span>
      </div>

      <h3 className={`mt-3 text-sm font-semibold ${unlocked ? "text-ink" : "text-muted"}`}>
        {achievement.name}
      </h3>
      <p className="mt-1 text-xs leading-5 text-muted">{achievement.description}</p>

      {earnedDate && (
        <p className="mt-auto pt-3 text-[11px] font-medium text-brand">
          Earned {earnedDate}
        </p>
      )}
    </article>
  );
}

/**
 * Calm reveal banner for newly unlocked achievements — no confetti or loud flashes.
 */
export function AchievementUnlockReveal({ achievement }: { achievement: AchievementDisplay }) {
  return (
    <div
      role="status"
      className="aitbaar-reveal-up flex items-center gap-4 rounded-xl border border-brand-border bg-brand-soft/60 p-4"
    >
      <AchievementEmblem
        iconKey={achievement.icon}
        tier={achievement.tier}
        unlocked
        size="lg"
        className="aitbaar-seal-in"
      />
      <div className="min-w-0">
        <p className="text-[11px] font-semibold tracking-[0.12em] text-brand uppercase">
          Achievement unlocked
        </p>
        <p className="mt-0.5 text-base font-bold text-ink">{achievement.name}</p>
        <p className="text-xs leading-5 text-muted">{achievement.description}</p>
      </div>
    </div>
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
        <li key={achievement.key}>
          <AchievementBadge achievement={achievement} />
        </li>
      ))}
    </ul>
  );
}

const PARTICIPANT_JOURNEY_KEYS = [
  "FIRST_FOOTPRINT",
  "THE_REGULAR",
  "ALWAYS_PRESENT",
  "COMMUNITY_VOYAGER",
  "CIRCLE_OF_25",
  "COMMUNITY_PILLAR",
  "COMMUNITY_CATALYST",
  "AITBAAR_VANGUARD",
  "AITBAAR_LEGACY",
] as const;

const ORGANIZER_JOURNEY_KEYS = [
  "FIRST_GATHERING",
  "COMMUNITY_SPARK",
  "GATHERING_MAKER",
  "COMMUNITY_BUILDER",
  "IMPACT_MAKER",
  "TRUSTED_HOST",
  "IMPACT_ARCHITECT",
  "COMMUNITY_ANCHOR",
  "COMMUNITY_VANGUARD",
  "LEGACY_BUILDER",
] as const;

/**
 * Displays the authentic milestone journey using the real achievement catalog.
 * Only marks achievements unlocked when present in `earned`.
 */
export function AchievementJourney({
  scope,
  earned,
}: {
  scope: AchievementScope;
  earned: AchievementDisplay[];
}) {
  const earnedByKey = new Map(earned.map((a) => [a.key, a]));
  const orderedKeys: readonly string[] =
    scope === "PARTICIPANT" ? PARTICIPANT_JOURNEY_KEYS : ORGANIZER_JOURNEY_KEYS;

  const milestones = orderedKeys
    .map((key) => ACHIEVEMENTS.find((def) => def.scope === scope && def.key === key))
    .filter((def): def is NonNullable<typeof def> => Boolean(def))
    .map((def) => {
      const actual = earnedByKey.get(def.key);
      return {
        display: {
          key: def.key,
          name: def.name,
          description: def.description,
          tier: def.tier,
          icon: def.icon,
          unlockedAt: actual?.unlockedAt ?? null,
        } satisfies AchievementDisplay,
        unlocked: Boolean(actual),
      };
    });

  const unlockedCount = milestones.filter((m) => m.unlocked).length;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
          {scope === "PARTICIPANT" ? "Participant milestone journey" : "Organizer impact journey"}
        </p>
        <p className="text-xs font-semibold text-brand tabular-nums">
          {unlockedCount} of {milestones.length} earned
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {milestones.map(({ display, unlocked }) => (
          <AchievementCard key={display.key} achievement={display} unlocked={unlocked} />
        ))}
      </div>
    </div>
  );
}
