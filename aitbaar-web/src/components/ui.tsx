import Link from "next/link";
import Image from "next/image";
import { AlertCircle, AlertTriangle, ArrowLeft, CheckCircle2, ChevronDown, Info } from "lucide-react";
import { cloneElement, isValidElement, type ComponentProps, type ReactElement, type ReactNode } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const buttonBase =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100";
const buttonVariants = {
  primary:
    "bg-brand text-white shadow-sm shadow-brand/20 hover:bg-brand-hover hover:shadow-md hover:shadow-brand/25",
  secondary:
    "border border-line bg-white text-ink shadow-xs hover:border-brand/35 hover:bg-surface",
  danger:
    "bg-bad text-white shadow-sm shadow-bad/20 hover:bg-red-800",
  ghost:
    "text-muted hover:bg-surface hover:text-ink",
} as const;

type Variant = keyof typeof buttonVariants;

export function Button({
  variant = "primary",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={cx(buttonBase, buttonVariants[variant], className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  className,
  children,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return (
    <Link className={cx(buttonBase, buttonVariants[variant], className)} {...props}>
      {children}
      {props.target === "_blank" && <NewTabHint />}
    </Link>
  );
}

const inputClass =
  "block w-full min-h-10 rounded-lg border border-line bg-white px-3.5 text-sm text-ink shadow-xs transition-colors placeholder:text-slate-400 hover:border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15 disabled:bg-surface disabled:text-muted aria-[invalid=true]:border-bad aria-[invalid=true]:focus:ring-bad/15";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cx(inputClass, className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cx(inputClass, "py-2.5", className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <div className="group relative">
      <select 
        className={cx(
          inputClass, 
          "appearance-none pr-10 cursor-pointer transition-all duration-200",
          "group-hover:border-brand/50 group-hover:shadow-sm",
          "focus:shadow-md focus:scale-[1.01]",
          className
        )} 
        {...props} 
      />
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted transition-transform duration-200 group-hover:text-brand group-focus-within:rotate-180"
        aria-hidden
      />
    </div>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  const hintId = `${htmlFor}-hint`;
  const errorId = `${htmlFor}-error`;
  const describedBy = error ? errorId : hint ? hintId : undefined;
  type ControlProps = { id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean | "true" | "false" };
  let control = children;
  if (describedBy && isValidElement(children)) {
    const el = children as ReactElement<ControlProps>;
    if (el.props.id === htmlFor) {
      control = cloneElement(el, {
        "aria-describedby": [el.props["aria-describedby"], describedBy].filter(Boolean).join(" "),
        ...(error ? { "aria-invalid": true } : {}),
      });
    }
  }
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink">
        {label}
      </label>
      {control}
      {hint && !error && (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-bad">
          {error}
        </p>
      )}
    </div>
  );
}

const badgeTones = {
  neutral: "bg-surface text-muted border-line",
  ok: "bg-ok-soft text-ok border-emerald-200",
  warn: "bg-warn-soft text-warn border-amber-200",
  bad: "bg-bad-soft text-bad border-red-200",
  brand: "bg-brand-soft text-brand border-brand-border",
} as const;

const badgeDots = {
  neutral: "bg-slate-400",
  ok: "bg-ok",
  warn: "bg-amber-600",
  bad: "bg-bad",
  brand: "bg-brand",
} as const;

export function Badge({
  tone = "neutral",
  dot = false,
  pulse = false,
  children,
}: {
  tone?: keyof typeof badgeTones;
  dot?: boolean;
  pulse?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        badgeTones[tone],
      )}
    >
      {(dot || pulse) && (
        <span className={cx("size-1.5 rounded-full", badgeDots[tone], pulse && "aitbaar-live-dot")} aria-hidden />
      )}
      {children}
    </span>
  );
}

export function Card({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cx("aitbaar-card-shadow rounded-xl border border-line bg-white", className)}
      {...props}
    />
  );
}

/** Screen-reader note for links that open in a new tab (WCAG 3.2.5). Place it inside the link. */
export function NewTabHint() {
  return <span className="sr-only"> (opens in a new tab)</span>;
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="mb-3 inline-flex min-h-8 items-center gap-1.5 rounded-md text-sm font-medium text-muted transition-colors hover:text-brand"
    >
      <ArrowLeft className="size-4" aria-hidden />
      {children}
    </Link>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1 text-xs font-semibold tracking-[0.12em] text-brand uppercase">{eyebrow}</p>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
}) {
  return (
    <Card className="p-4 transition-colors hover:border-brand/30 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold tracking-wider text-muted uppercase">{label}</p>
        {icon && (
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand [&>svg]:size-4">
            {icon}
          </span>
        )}
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-ink sm:text-3xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </Card>
  );
}

export function ProgressBar({ value, max, label }: { value: number; max: number; label?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0;
  return (
    <div className="w-full" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
        <div
          className="h-full rounded-full bg-brand transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-white/80 px-6 py-12 text-center">
      {icon && (
        <span className="mx-auto mb-3 grid size-11 place-items-center rounded-full bg-brand-soft text-brand [&>svg]:size-5">
          {icon}
        </span>
      )}
      <p className="text-base font-semibold text-ink">{title}</p>
      {description && <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">{description}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function Notice({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "ok" | "bad" | "warn";
  children: ReactNode;
}) {
  const tones = {
    neutral: "border-line border-l-slate-400 bg-surface text-ink",
    ok: "border-emerald-200 border-l-ok bg-ok-soft text-ok",
    bad: "border-red-200 border-l-bad bg-bad-soft text-bad",
    warn: "border-amber-200 border-l-amber-600 bg-warn-soft text-warn",
  };
  const Icon = tone === "ok" ? CheckCircle2 : tone === "bad" ? AlertCircle : tone === "warn" ? AlertTriangle : Info;
  return (
    <div
      role={tone === "bad" ? "alert" : "status"}
      className={cx("flex items-start gap-2.5 rounded-lg border border-l-4 px-3.5 py-3 text-sm", tones[tone])}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function TableWrap({ children }: { children: ReactNode }) {
  return (
    <div className="aitbaar-card-shadow overflow-x-auto rounded-xl border border-line bg-white">
      <table className="w-full min-w-[40rem] text-left text-sm">{children}</table>
    </div>
  );
}

export const th = "border-b border-line bg-surface px-4 py-3 text-xs font-semibold tracking-wider text-muted uppercase";
export const td = "border-t border-line/80 px-4 py-3.5 align-middle";

export function Pagination({
  page,
  pageSize,
  total,
  hrefFor,
}: {
  page: number;
  pageSize: number;
  total: number;
  hrefFor: (page: number) => string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between text-sm">
      <span className="text-muted">
        Page {page} of {pages} · {total} total
      </span>
      <div className="flex gap-2">
        {page > 1 && (
          <ButtonLink variant="secondary" href={hrefFor(page - 1)}>
            Previous
          </ButtonLink>
        )}
        {page < pages && (
          <ButtonLink variant="secondary" href={hrefFor(page + 1)}>
            Next
          </ButtonLink>
        )}
      </div>
    </nav>
  );
}

export function Brand({ className }: { className?: string }) {
  return (
    <Link href="/" aria-label="Aitbaar home" className={cx("inline-flex items-center gap-2.5 leading-none", className)}>
      <Image src="/brand-shield.svg" alt="" width="36" height="36" className="size-9 shrink-0 rounded-lg shadow-xs" />
      <span className="text-lg font-bold tracking-tight text-brand">Aitbaar</span>
    </Link>
  );
}

export function formatDate(date: Date | string) {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(new Date(date));
}

export function formatDateTime(date: Date | string) {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(date));
}

export { cx };

