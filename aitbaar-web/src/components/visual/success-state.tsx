import type { ReactNode } from "react";

/**
 * Calm, trustworthy confirmation state for check-in completion and certificate readiness.
 * Avoids loud confetti or gamified flashes; uses crisp stroke drawing and restrained motion.
 */
export function SuccessState({
  title,
  description,
  meta,
  action,
  className = "",
}: {
  title: string;
  description: string;
  meta?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={`aitbaar-reveal-up rounded-xl border border-emerald-200 bg-ok-soft/60 p-5 text-center sm:p-6 ${className}`}
    >
      <svg
        viewBox="0 0 56 56"
        fill="none"
        aria-hidden="true"
        className="mx-auto size-12 aitbaar-seal-in"
      >
        <circle cx="28" cy="28" r="26" fill="#e7f6ec" stroke="#86efac" strokeWidth="1.5" />
        <circle cx="28" cy="28" r="19" fill="#14463c" />
        <path
          d="M20.5 28.5L25.5 33.5L36 22.5"
          stroke="#ffffff"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="aitbaar-draw-check"
        />
      </svg>
      <h2 className="mt-3 text-lg font-bold tracking-tight text-ink">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-sm text-sm leading-6 text-muted">{description}</p>
      {meta && (
        <p className="mx-auto mt-3 inline-block rounded-lg border border-emerald-200/80 bg-white/90 px-3 py-1 font-mono text-xs font-semibold text-ink">
          {meta}
        </p>
      )}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
