import {
  Award,
  Check,
  CheckCircle2,
  ClipboardList,
  QrCode,
  ShieldCheck,
} from "lucide-react";

export type JourneyStageState = "complete" | "current" | "upcoming";

export interface JourneyStep {
  key: string;
  label: string;
  description?: string;
  state: JourneyStageState;
}

const DEFAULT_ICONS = {
  registration: ClipboardList,
  attendance: QrCode,
  eligibility: CheckCircle2,
  certificate: Award,
  verification: ShieldCheck,
} as const;

/**
 * Compact visual progression indicator for the Aitbaar lifecycle:
 * Registration → Attendance → Eligibility → Certificate → Verification.
 * Horizontal on desktop/tablet, vertical on compact mobile screens.
 */
export function ProgressJourney({
  steps,
  compact = false,
  className = "",
}: {
  steps: JourneyStep[];
  compact?: boolean;
  className?: string;
}) {
  if (compact) {
    return (
      <ol
        aria-label="Event credential progress"
        className={`flex flex-wrap items-center gap-x-2 gap-y-2 ${className}`}
      >
        {steps.map((step, index) => {
          const isComplete = step.state === "complete";
          const isCurrent = step.state === "current";
          return (
            <li key={step.key} className="inline-flex items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                  isComplete
                    ? "border-emerald-200 bg-ok-soft text-ok"
                    : isCurrent
                      ? "border-brand-border bg-brand-soft text-brand"
                      : "border-line bg-surface text-muted"
                }`}
              >
                {isComplete ? (
                  <Check className="size-3" aria-hidden="true" />
                ) : (
                  <span
                    aria-hidden="true"
                    className={`size-1.5 rounded-full ${isCurrent ? "bg-brand" : "bg-slate-300"}`}
                  />
                )}
                {step.label}
              </span>
              {index < steps.length - 1 && (
                <span aria-hidden="true" className="text-xs text-slate-300">→</span>
              )}
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <ol
      aria-label="Aitbaar event lifecycle"
      className={`grid gap-4 md:grid-cols-5 md:gap-3 ${className}`}
    >
      {steps.map((step, index) => {
        const Icon = DEFAULT_ICONS[step.key as keyof typeof DEFAULT_ICONS] ?? CheckCircle2;
        const isComplete = step.state === "complete";
        const isCurrent = step.state === "current";

        return (
          <li
            key={step.key}
            className="relative flex gap-4 md:flex-col md:gap-3"
          >
            {/* Connector line: vertical on mobile, horizontal on desktop */}
            {index < steps.length - 1 && (
              <>
                <span
                  aria-hidden="true"
                  className="absolute left-5 top-11 bottom-[-1rem] w-px bg-line md:hidden"
                />
                <span
                  aria-hidden="true"
                  className={`hidden md:block absolute left-11 right-[-0.75rem] top-5 h-px ${
                    isComplete ? "bg-brand/40" : "bg-line"
                  }`}
                />
              </>
            )}

            <span
              className={`relative z-10 grid size-10 shrink-0 place-items-center rounded-xl border transition-colors ${
                isComplete
                  ? "border-brand bg-brand text-white"
                  : isCurrent
                    ? "border-brand-border bg-brand-soft text-brand"
                    : "border-line bg-white text-muted"
              }`}
            >
              {isComplete ? (
                <Check className="size-4.5" aria-hidden="true" />
              ) : (
                <Icon className="size-4.5" strokeWidth={1.8} aria-hidden="true" />
              )}
            </span>

            <div className="min-w-0 pb-2 md:pb-0 md:pr-2">
              <p className="text-[11px] font-semibold tracking-[0.1em] text-brand uppercase">
                0{index + 1} · {step.label}
              </p>
              {step.description && (
                <p className="mt-1 text-sm leading-6 text-muted">{step.description}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Full 5-stage editorial explanation of Aitbaar's core lifecycle for public marketing pages.
 */
export function LifecycleShowcase({ className = "" }: { className?: string }) {
  const steps: JourneyStep[] = [
    {
      key: "registration",
      label: "Registration",
      description: "Guests claim a seat with clear event capacity, schedules, and optional approval.",
      state: "current",
    },
    {
      key: "attendance",
      label: "Attendance",
      description: "Live rotating QR codes or organizer check-in record real presence for each day.",
      state: "current",
    },
    {
      key: "eligibility",
      label: "Eligibility",
      description: "Aitbaar evaluates verified check-ins against day or multi-day completion rules.",
      state: "current",
    },
    {
      key: "certificate",
      label: "Certificate",
      description: "Eligible attendees generate a signed credential directly from their portal.",
      state: "current",
    },
    {
      key: "verification",
      label: "Verification",
      description: "Anyone can confirm authenticity anytime by certificate ID or QR scan.",
      state: "complete",
    },
  ];

  return <ProgressJourney steps={steps} className={className} />;
}
