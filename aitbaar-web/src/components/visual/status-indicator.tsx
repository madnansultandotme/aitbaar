import type { ReactNode } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock3,
  Radio,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { AnimatedCounter } from "./motion";

export type TrustStatusTone = "verified" | "valid" | "live" | "eligible" | "pending" | "closed" | "revoked";

const STATUS_CONFIG: Record<
  TrustStatusTone,
  { icon: typeof ShieldCheck; classes: string; dot?: string; pulse?: boolean }
> = {
  verified: { icon: ShieldCheck, classes: "border-emerald-200 bg-ok-soft text-ok" },
  valid: { icon: CheckCircle2, classes: "border-emerald-200 bg-ok-soft text-ok" },
  eligible: { icon: Award, classes: "border-brand-border bg-brand-soft text-brand" },
  live: { icon: Radio, classes: "border-emerald-200 bg-ok-soft text-ok", dot: "bg-ok", pulse: true },
  pending: { icon: Clock3, classes: "border-amber-200 bg-warn-soft text-warn" },
  closed: { icon: AlertTriangle, classes: "border-line bg-surface text-muted" },
  revoked: { icon: XCircle, classes: "border-red-200 bg-bad-soft text-bad" },
};

/**
 * Consistent trust and state indicator pairing icon + label + semantic styling.
 * Never relies on color alone to communicate state.
 */
export function StatusIndicator({
  tone,
  label,
  className = "",
}: {
  tone: TrustStatusTone;
  label: string;
  className?: string;
}) {
  const cfg = STATUS_CONFIG[tone];
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${cfg.classes} ${className}`}
    >
      {cfg.dot ? (
        <span className={`size-1.5 rounded-full ${cfg.dot} ${cfg.pulse ? "aitbaar-live-dot" : ""}`} aria-hidden="true" />
      ) : (
        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      )}
      {label}
    </span>
  );
}

/**
 * Restrained editorial metric block supporting optional live viewport counting.
 */
export function ImpactMetric({
  label,
  value,
  hint,
  icon,
  animate = false,
  suffix = "",
  className = "",
}: {
  label: string;
  value: number | string;
  hint?: string;
  icon?: ReactNode;
  animate?: boolean;
  suffix?: string;
  className?: string;
}) {
  return (
    <div className={`rounded-xl border border-line bg-white p-5 transition-[border-color,box-shadow] duration-200 hover:border-brand/30 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">{label}</p>
        {icon && (
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand [&>svg]:size-4" aria-hidden="true">
            {icon}
          </span>
        )}
      </div>
      <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums text-ink">
        {typeof value === "number" && animate ? (
          <AnimatedCounter value={value} suffix={suffix} />
        ) : (
          <>
            {typeof value === "number" ? value.toLocaleString() : value}
            {suffix}
          </>
        )}
      </p>
      {hint && <p className="mt-1.5 text-xs leading-5 text-muted">{hint}</p>}
    </div>
  );
}
