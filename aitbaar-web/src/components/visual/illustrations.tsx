import type { EventCategory } from "@/generated/prisma/client";
import {
  Briefcase,
  Cpu,
  FlaskConical,
  GraduationCap,
  HeartPulse,
  Palette,
  Sprout,
  TrendingUp,
  Users,
  CalendarDays,
} from "lucide-react";
import type { AchievementTier } from "@/lib/reputation/scoring";

/**
 * Cohesive editorial SVG illustration system for Aitbaar.
 * Palette locked strictly to brand tokens:
 *   - deep emerald: #14463c
 *   - soft emerald: #e6f1ee / #b6d8ce
 *   - muted gold:   #b5944e / #fbf6ea
 *   - slate ink:    #0f172a / #475569 / #dce2e9
 */

export function VerificationSeal({
  state = "verified",
  size = "md",
  className = "",
}: {
  state?: "verified" | "revoked" | "not-found";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const dim = size === "sm" ? "size-12" : size === "lg" ? "size-20" : "size-16";
  const palette =
    state === "verified"
      ? { ring: "#b6d8ce", fill: "#e6f1ee", inner: "#14463c", accent: "#b5944e", stroke: "#ffffff" }
      : state === "revoked"
        ? { ring: "#fecaca", fill: "#fee2e2", inner: "#b91c1c", accent: "#991b1b", stroke: "#ffffff" }
        : { ring: "#dce2e9", fill: "#f5f7fa", inner: "#475569", accent: "#94a3b8", stroke: "#ffffff" };

  return (
    <svg
      viewBox="0 0 88 88"
      fill="none"
      aria-hidden="true"
      className={`${dim} shrink-0 aitbaar-seal-in ${className}`}
    >
      {/* Subtle architectural outer seal */}
      <circle cx="44" cy="44" r="41" fill={palette.fill} stroke={palette.ring} strokeWidth="1.5" />
      <circle
        cx="44"
        cy="44"
        r="35"
        stroke={palette.accent}
        strokeWidth="1"
        strokeDasharray="2.5 3.5"
        opacity="0.7"
      />
      {/* Inner crest shield */}
      <path
        d="M44 18L63 25.5V41.5C63 54.4 55 64.6 44 69C33 64.6 25 54.4 25 41.5V25.5L44 18Z"
        fill={palette.inner}
      />
      <path
        d="M44 21.5L59.5 27.6V41.5C59.5 52.3 53 60.8 44 65C35 60.8 28.5 52.3 28.5 41.5V27.6L44 21.5Z"
        stroke={palette.stroke}
        strokeWidth="1"
        opacity="0.24"
      />
      {state === "verified" && (
        <path
          d="M35.5 43.5L41.5 49.5L53 37"
          stroke={palette.stroke}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="aitbaar-draw-check"
        />
      )}
      {state === "revoked" && (
        <>
          <path
            d="M37 37L51 51"
            stroke={palette.stroke}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M51 37L37 51"
            stroke={palette.stroke}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </>
      )}
      {state === "not-found" && (
        <>
          <circle cx="42" cy="41" r="7" stroke={palette.stroke} strokeWidth="2.8" />
          <path d="M47 46L53 52" stroke={palette.stroke} strokeWidth="2.8" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export type EmptyIllustrationVariant =
  | "events"
  | "achievements"
  | "leaderboard"
  | "certificates"
  | "attendees"
  | "error";

export function EmptyStateIllustration({
  variant,
  className = "",
}: {
  variant: EmptyIllustrationVariant;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 180 120"
      fill="none"
      aria-hidden="true"
      className={`mx-auto h-24 w-auto select-none ${className}`}
    >
      {/* Subtle architectural baseline */}
      <line x1="20" y1="98" x2="160" y2="98" stroke="#dce2e9" strokeWidth="1.5" strokeLinecap="round" />

      {variant === "events" && (
        <>
          {/* Calm empty gathering stage */}
          <rect x="44" y="34" width="92" height="52" rx="6" fill="#f5f7fa" stroke="#dce2e9" strokeWidth="1.5" />
          <rect x="56" y="46" width="38" height="28" rx="4" fill="#e6f1ee" stroke="#b6d8ce" strokeWidth="1.2" />
          <line x1="65" y1="56" x2="85" y2="56" stroke="#14463c" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="65" y1="63" x2="79" y2="63" stroke="#14463c" strokeWidth="1.4" strokeLinecap="round" opacity="0.55" />
          <rect x="104" y="48" width="20" height="24" rx="4" fill="#fbf6ea" stroke="#e5d5b0" strokeWidth="1.2" />
          <circle cx="114" cy="60" r="5" fill="#b5944e" opacity="0.7" />
          {/* Minimal podium & seats */}
          <rect x="34" y="86" width="112" height="6" rx="3" fill="#14463c" opacity="0.14" />
          <circle cx="58" cy="24" r="2.5" fill="#b5944e" opacity="0.7" />
          <circle cx="122" cy="24" r="2" fill="#14463c" opacity="0.35" />
        </>
      )}

      {variant === "achievements" && (
        <>
          {/* Unfinished stepping path / journey */}
          <path
            d="M34 86C58 86 64 56 90 56C116 56 122 30 146 30"
            stroke="#b6d8ce"
            strokeWidth="2"
            strokeDasharray="4 5"
            strokeLinecap="round"
          />
          <circle cx="34" cy="86" r="10" fill="#e6f1ee" stroke="#14463c" strokeWidth="1.8" />
          <circle cx="34" cy="86" r="3.5" fill="#14463c" />
          <circle cx="90" cy="56" r="9" fill="#ffffff" stroke="#b6d8ce" strokeWidth="1.8" />
          <circle cx="90" cy="56" r="2.5" fill="#b6d8ce" />
          <circle cx="146" cy="30" r="11" fill="#fbf6ea" stroke="#b5944e" strokeWidth="1.6" strokeDasharray="3 3" />
          <path
            d="M146 24L147.8 28.2L152 30L147.8 31.8L146 36L144.2 31.8L140 30L144.2 28.2Z"
            fill="#b5944e"
            opacity="0.75"
          />
        </>
      )}

      {variant === "leaderboard" && (
        <>
          {/* Quiet architectural community network */}
          <line x1="56" y1="62" x2="90" y2="38" stroke="#b6d8ce" strokeWidth="1.6" />
          <line x1="90" y1="38" x2="124" y2="54" stroke="#b6d8ce" strokeWidth="1.6" />
          <line x1="56" y1="62" x2="90" y2="78" stroke="#dce2e9" strokeWidth="1.5" />
          <line x1="90" y1="78" x2="124" y2="54" stroke="#dce2e9" strokeWidth="1.5" />
          <rect x="78" y="26" width="24" height="24" rx="12" fill="#e6f1ee" stroke="#14463c" strokeWidth="1.6" />
          <circle cx="90" cy="38" r="4" fill="#14463c" />
          <circle cx="56" cy="62" r="9" fill="#ffffff" stroke="#b6d8ce" strokeWidth="1.6" />
          <circle cx="56" cy="62" r="3" fill="#475569" opacity="0.55" />
          <circle cx="124" cy="54" r="10" fill="#fbf6ea" stroke="#b5944e" strokeWidth="1.5" />
          <circle cx="124" cy="54" r="3" fill="#b5944e" />
          <circle cx="90" cy="78" r="7.5" fill="#f5f7fa" stroke="#dce2e9" strokeWidth="1.5" />
        </>
      )}

      {variant === "certificates" && (
        <>
          {/* Minimalist credential dossier with seal */}
          <rect x="46" y="28" width="88" height="60" rx="6" fill="#ffffff" stroke="#dce2e9" strokeWidth="1.5" />
          <rect x="56" y="40" width="46" height="4" rx="2" fill="#14463c" opacity="0.8" />
          <rect x="56" y="50" width="60" height="3" rx="1.5" fill="#dce2e9" />
          <rect x="56" y="58" width="48" height="3" rx="1.5" fill="#dce2e9" />
          <rect x="56" y="70" width="28" height="3" rx="1.5" fill="#b6d8ce" />
          <circle cx="114" cy="69" r="9" fill="#fbf6ea" stroke="#b5944e" strokeWidth="1.5" />
          <path d="M110.5 69L113 71.5L117.5 66.5" stroke="#b5944e" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      {variant === "attendees" && (
        <>
          {/* Minimalist empty audience rows with subtle center spotlight */}
          <path d="M52 44C52 38 56 34 62 34H118C124 34 128 38 128 44V52H52V44Z" fill="#f5f7fa" stroke="#dce2e9" strokeWidth="1.5" />
          <circle cx="90" cy="43" r="4" fill="#b6d8ce" />
          <rect x="38" y="62" width="28" height="22" rx="6" fill="#e6f1ee" stroke="#b6d8ce" strokeWidth="1.4" />
          <circle cx="52" cy="70" r="3.5" fill="#14463c" opacity="0.65" />
          <rect x="76" y="60" width="28" height="24" rx="6" fill="#ffffff" stroke="#14463c" strokeWidth="1.5" strokeDasharray="3 2.5" />
          <circle cx="90" cy="69" r="3.5" stroke="#14463c" strokeWidth="1.4" opacity="0.55" />
          <rect x="114" y="62" width="28" height="22" rx="6" fill="#fbf6ea" stroke="#e5d5b0" strokeWidth="1.4" />
          <circle cx="128" cy="70" r="3.5" fill="#b5944e" opacity="0.7" />
          <rect x="44" y="88" width="16" height="4" rx="2" fill="#dce2e9" />
          <rect x="82" y="88" width="16" height="4" rx="2" fill="#b6d8ce" />
          <rect x="120" y="88" width="16" height="4" rx="2" fill="#e5d5b0" />
        </>
      )}

      {variant === "error" && (
        <>
          {/* Calm compass / interrupted line */}
          <circle cx="90" cy="52" r="28" fill="#f5f7fa" stroke="#dce2e9" strokeWidth="1.5" />
          <path d="M50 52H72" stroke="#dce2e9" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M108 52H130" stroke="#dce2e9" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="90" cy="52" r="14" fill="#ffffff" stroke="#14463c" strokeWidth="1.6" strokeDasharray="3 3" />
          <line x1="90" y1="45" x2="90" y2="54" stroke="#14463c" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="90" cy="59.5" r="1.5" fill="#14463c" />
        </>
      )}
    </svg>
  );
}

const TIER_PALETTE: Record<AchievementTier, { bg: string; stroke: string; accent: string }> = {
  FOUNDATION: { bg: "#f5f7fa", stroke: "#b6d8ce", accent: "#14463c" },
  COMMUNITY: { bg: "#e6f1ee", stroke: "#8dbfb1", accent: "#14463c" },
  DISTINCTION: { bg: "#fbf6ea", stroke: "#d9be83", accent: "#9a742b" },
  LEGACY: { bg: "#14463c", stroke: "#0e352d", accent: "#e8d29c" },
};

/**
 * Cohesive geometric achievement emblem family.
 * Every emblem shares the same 32x32 architectural frame, 1.75px stroke language,
 * and calm brand palette — never mixing unrelated icon libraries.
 */
export function AchievementEmblem({
  iconKey,
  tier = "FOUNDATION",
  unlocked = true,
  size = "sm",
  className = "",
}: {
  iconKey: string;
  tier?: AchievementTier;
  unlocked?: boolean;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const dim =
    size === "xs"
      ? "size-5"
      : size === "sm"
        ? "size-6"
        : size === "lg"
          ? "size-12"
          : "size-9";

  const colors = unlocked
    ? TIER_PALETTE[tier]
    : { bg: "#f5f7fa", stroke: "#dce2e9", accent: "#94a3b8" };

  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={`${dim} shrink-0 ${className}`}
    >
      {/* Shared architectural octagon-rounded frame */}
      <rect
        x="2.5"
        y="2.5"
        width="31"
        height="31"
        rx={tier === "LEGACY" ? "15.5" : "10"}
        fill={colors.bg}
        stroke={colors.stroke}
        strokeWidth="1.5"
      />
      {renderEmblemGlyph(iconKey, colors.accent)}
    </svg>
  );
}

function renderEmblemGlyph(key: string, stroke: string) {
  switch (key) {
    case "footprints":
      return (
        <>
          <ellipse cx="14.5" cy="14" rx="2.6" ry="3.6" fill={stroke} opacity="0.9" />
          <circle cx="14.5" cy="19.5" r="1.4" fill={stroke} opacity="0.65" />
          <ellipse cx="21.5" cy="19" rx="2.6" ry="3.6" fill={stroke} opacity="0.9" />
          <circle cx="21.5" cy="24.5" r="1.4" fill={stroke} opacity="0.65" />
        </>
      );
    case "calendar-check":
    case "calendar-days":
      return (
        <>
          <rect x="10.5" y="12" width="15" height="13.5" rx="2.2" stroke={stroke} strokeWidth="1.75" />
          <path d="M10.5 16.5H25.5M14.5 10V13.2M21.5 10V13.2" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" />
          <path d="M15 21L17.2 23L21.5 18.8" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "check-circle":
    case "shield-check":
      return (
        <>
          <path
            d="M18 9.5L25.5 12.6V18.4C25.5 22.8 22.3 25.8 18 27.2C13.7 25.8 10.5 22.8 10.5 18.4V12.6L18 9.5Z"
            stroke={stroke}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path d="M14.6 18.3L17 20.7L21.7 15.8" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "compass":
      return (
        <>
          <circle cx="18" cy="18" r="8" stroke={stroke} strokeWidth="1.75" />
          <path d="M21.8 14.2L19.4 19.4L14.2 21.8L16.6 16.6L21.8 14.2Z" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
        </>
      );
    case "network":
    case "git-branch":
      return (
        <>
          <circle cx="18" cy="11.5" r="2.3" stroke={stroke} strokeWidth="1.75" />
          <circle cx="11.5" cy="23.5" r="2.3" stroke={stroke} strokeWidth="1.75" />
          <circle cx="24.5" cy="23.5" r="2.3" stroke={stroke} strokeWidth="1.75" />
          <path d="M16.8 13.6L12.7 21.4M19.2 13.6L23.3 21.4M13.8 23.5H22.2" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
        </>
      );
    case "users":
    case "users-round":
    case "handshake":
      return (
        <>
          <circle cx="14.5" cy="15.2" r="2.8" stroke={stroke} strokeWidth="1.75" />
          <circle cx="21.8" cy="16" r="2.3" stroke={stroke} strokeWidth="1.6" opacity="0.75" />
          <path d="M9.8 24.5C10.5 21.4 12.2 20 14.5 20C16.8 20 18.5 21.4 19.2 24.5" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" />
          <path d="M20.2 20.6C22.4 20.4 24.5 21.6 25.5 24.2" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" opacity="0.75" />
        </>
      );
    case "landmark":
    case "building":
      return (
        <>
          <path d="M10.5 15L18 10.2L25.5 15H10.5Z" stroke={stroke} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M13 15.5V23M18 15.5V23M23 15.5V23M10 24.5H26" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" />
        </>
      );
    case "repeat":
    case "clock":
      return (
        <>
          <circle cx="18" cy="18" r="8" stroke={stroke} strokeWidth="1.75" />
          <path d="M18 13.5V18L21.5 20" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "sparkles":
      return (
        <>
          <path
            d="M18 9.5L20 15.5L26 17.5L20 19.5L18 25.5L16 19.5L10 17.5L16 15.5L18 9.5Z"
            stroke={stroke}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
        </>
      );
    case "award":
    case "medal":
    default:
      return (
        <>
          <circle cx="18" cy="15.5" r="5.5" stroke={stroke} strokeWidth="1.75" />
          <path d="M14.8 20.5L13.5 26.5L18 24L22.5 26.5L21.2 20.5" stroke={stroke} strokeWidth="1.75" strokeLinejoin="round" />
        </>
      );
  }
}

const CATEGORY_ICON: Record<EventCategory, typeof CalendarDays> = {
  TECHNOLOGY: Cpu,
  BUSINESS: Briefcase,
  EDUCATION: GraduationCap,
  ARTS_CULTURE: Palette,
  COMMUNITY: Users,
  HEALTH_WELLNESS: HeartPulse,
  SCIENCE: FlaskConical,
  CAREER: TrendingUp,
  SOCIAL_IMPACT: Sprout,
  OTHER: CalendarDays,
};

/**
 * Intentional editorial fallback cover for events without a custom photograph.
 * Uses subtle category-specific geometric structure and muted emerald/gold tones.
 */
export function EventVisualFallback({
  category,
  date,
  className = "",
}: {
  category: EventCategory;
  date?: Date | string;
  className?: string;
}) {
  const Icon = CATEGORY_ICON[category] ?? CalendarDays;
  const parsedDate = date ? new Date(date) : null;
  const day = parsedDate && !Number.isNaN(parsedDate.getTime())
    ? new Intl.DateTimeFormat("en-US", { day: "numeric", timeZone: "UTC" }).format(parsedDate)
    : null;
  const month = parsedDate && !Number.isNaN(parsedDate.getTime())
    ? new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(parsedDate).toUpperCase()
    : null;

  // Deterministic subtle pattern index per category so neighboring cards feel curated
  const patternShift =
    category === "TECHNOLOGY" || category === "SCIENCE"
      ? "grid"
      : category === "ARTS_CULTURE" || category === "COMMUNITY"
        ? "arcs"
        : "lines";

  return (
    <div
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#f2f6f5] p-5 ${className}`}
      aria-hidden="true"
    >
      {/* Subtle geometric composition */}
      <svg
        viewBox="0 0 320 200"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        {patternShift === "grid" && (
          <g stroke="#14463c" strokeOpacity="0.08" strokeWidth="1">
            <path d="M0 50H320M0 100H320M0 150H320M80 0V200M160 0V200M240 0V200" />
            <circle cx="240" cy="50" r="36" stroke="#b5944e" strokeOpacity="0.22" strokeWidth="1.2" />
            <circle cx="240" cy="50" r="6" fill="#14463c" fillOpacity="0.14" />
          </g>
        )}
        {patternShift === "arcs" && (
          <g stroke="#14463c" strokeOpacity="0.09" strokeWidth="1.2">
            <circle cx="275" cy="175" r="88" />
            <circle cx="275" cy="175" r="126" strokeOpacity="0.06" />
            <circle cx="275" cy="175" r="50" stroke="#b5944e" strokeOpacity="0.24" />
          </g>
        )}
        {patternShift === "lines" && (
          <g stroke="#14463c" strokeOpacity="0.08" strokeWidth="1.1">
            <path d="M180 -10L310 210M215 -10L345 210M250 -10L380 210" />
            <rect x="234" y="28" width="54" height="54" rx="12" stroke="#b5944e" strokeOpacity="0.26" strokeWidth="1.2" />
          </g>
        )}
      </svg>

      {/* Top row: category glyph + optional date stamp */}
      <div className="relative flex items-start justify-between gap-2">
        <span className="grid size-10 place-items-center rounded-xl border border-brand-border bg-white/90 text-brand">
          <Icon className="size-4.5" strokeWidth={1.75} />
        </span>
        {day && month && (
          <div className="rounded-lg border border-line bg-white/90 px-2.5 py-1.5 text-center leading-none">
            <p className="text-[10px] font-semibold tracking-[0.14em] text-brand">{month}</p>
            <p className="mt-0.5 text-base font-bold tabular-nums text-ink">{day}</p>
          </div>
        )}
      </div>

      {/* Bottom hairline marker */}
      <div className="relative flex items-center gap-2">
        <span className="h-px w-6 bg-brand/40" />
        <span className="text-[11px] font-semibold tracking-[0.14em] text-brand/80 uppercase">
          Community Event
        </span>
      </div>
    </div>
  );
}
