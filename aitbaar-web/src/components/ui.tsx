import Link from "next/link";
import Image from "next/image";
import { AlertCircle, AlertTriangle, ArrowLeft, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Info } from "lucide-react";
import { cloneElement, isValidElement, type ComponentProps, type ReactElement, type ReactNode } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export const textLinkClass =
  "cursor-pointer font-semibold text-brand underline decoration-brand/35 underline-offset-4 transition-colors duration-150 hover:text-brand-hover hover:decoration-brand focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export function TextLink({ className, children, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link className={cx(textLinkClass, className)} {...props}>
      {children}
      {props.target === "_blank" && <NewTabHint />}
    </Link>
  );
}

const buttonBase =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold whitespace-nowrap transition-[color,background-color,border-color,transform,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100";
const buttonVariants = {
  primary:
    "bg-brand text-white hover:bg-brand-hover",
  secondary:
    "border border-line bg-white text-ink hover:border-brand/35 hover:bg-surface",
  danger:
    "bg-bad text-white hover:bg-red-800",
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

export const inputClass =
  "block w-full min-h-11 rounded-lg border border-line bg-white px-3.5 text-base text-ink shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-[border-color,box-shadow,background-color] duration-150 placeholder:text-slate-500 hover:border-brand/45 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15 disabled:cursor-not-allowed disabled:bg-surface disabled:text-muted aria-[invalid=true]:border-bad aria-[invalid=true]:focus:ring-bad/15 sm:text-sm";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cx(inputClass, className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cx(inputClass, "py-2.5", className)} {...props} />;
}

export function Select({
  className,
  wrapperClassName,
  ...props
}: ComponentProps<"select"> & { wrapperClassName?: string }) {
  return (
    <div className={cx("group relative", wrapperClassName)}>
      <select
        className={cx(
          inputClass,
          "cursor-pointer appearance-none pr-10",
          className,
        )}
        {...props}
      />
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted transition-colors duration-150 group-hover:text-ink group-focus-within:text-brand"
        aria-hidden
      />
    </div>
  );
}

export const checkboxClass =
  "size-4 shrink-0 cursor-pointer rounded border border-slate-300 bg-white accent-brand transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50";

export function Checkbox({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  return <input type="checkbox" className={cx(checkboxClass, className)} {...props} />;
}

export const radioClass =
  "size-4 shrink-0 cursor-pointer border border-slate-300 bg-white accent-brand transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50";

export function Radio({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  return <input type="radio" className={cx(radioClass, className)} {...props} />;
}

export function Switch({
  checked,
  onCheckedChange,
  disabled,
  name,
  id,
  label,
  hint,
  className,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  name?: string;
  id?: string;
  label: string;
  hint?: string;
  className?: string;
}) {
  return (
    <label
      htmlFor={id}
      className={cx(
        "group flex items-start justify-between gap-4 rounded-lg border border-transparent py-1 text-sm transition-colors",
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
        className,
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-ink transition-colors group-hover:text-brand">{label}</span>
        {hint && <span className="mt-0.5 block text-xs leading-5 text-muted">{hint}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0 items-center">
        <input
          id={id}
          type="checkbox"
          name={name}
          checked={checked}
          disabled={disabled}
          onChange={(e) => onCheckedChange(e.target.checked)}
          className="peer sr-only"
          role="switch"
          aria-checked={checked}
        />
        <span
          aria-hidden
          className={cx(
            "relative inline-flex h-6 w-11 items-center rounded-full border transition-colors duration-150 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand",
            checked
              ? "border-brand bg-brand"
              : "border-slate-300 bg-slate-200 group-hover:border-slate-400",
          )}
        >
          <span
            className={cx(
              "inline-block size-4 rounded-full bg-white shadow-xs transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]",
              checked ? "translate-x-5.5" : "translate-x-0.5",
            )}
          />
        </span>
      </span>
    </label>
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
      className={cx("rounded-xl border border-line bg-white", className)}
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
      className="mb-3 inline-flex min-h-8 items-center gap-1.5 rounded-md text-sm font-medium text-ink/80 underline decoration-line underline-offset-4 transition-colors hover:text-brand hover:decoration-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      <ArrowLeft className="size-4 text-brand" aria-hidden />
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
    <div className="w-full" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label ?? "Progress"}>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
        <div
          className="h-full w-full origin-left rounded-full bg-brand transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ transform: `scaleX(${pct / 100})` }}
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
    <div className="overflow-x-auto rounded-xl border border-line bg-white">
      <table className="w-full min-w-[40rem] text-left text-sm">{children}</table>
    </div>
  );
}

export const th = "border-b border-line bg-surface px-4 py-3 text-xs font-semibold tracking-wider text-muted uppercase";
export const td = "border-t border-line/80 px-4 py-3.5 align-middle";

function buildPageRange(current: number, total: number): (number | "ellipsis")[] {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | "ellipsis")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push("ellipsis");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push("ellipsis");
  pages.push(total);
  return pages;
}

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
  const range = buildPageRange(page, pages);
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  return (
    <nav
      aria-label="Pagination"
      className="mt-5 flex flex-col gap-3 border-t border-line pt-4 text-sm sm:flex-row sm:items-center sm:justify-between"
    >
      <span className="tabular-nums text-xs text-muted">
        Showing <strong className="font-semibold text-ink">{from}–{to}</strong> of{" "}
        <strong className="font-semibold text-ink">{total}</strong>
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        {page > 1 ? (
          <ButtonLink variant="secondary" href={hrefFor(page - 1)} className="min-h-9 px-3 text-xs">
            <ChevronLeft className="size-3.5" aria-hidden />
            Previous
          </ButtonLink>
        ) : (
          <span
            aria-disabled="true"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-surface/60 px-3 text-xs font-semibold text-muted/60"
          >
            <ChevronLeft className="size-3.5" aria-hidden />
            Previous
          </span>
        )}

        <div className="hidden items-center gap-1 sm:flex">
          {range.map((entry, i) =>
            entry === "ellipsis" ? (
              <span key={`e-${i}`} className="px-1.5 text-xs text-muted" aria-hidden>
                …
              </span>
            ) : entry === page ? (
              <span
                key={entry}
                aria-current="page"
                className="grid min-h-9 min-w-9 place-items-center rounded-lg bg-brand px-2.5 text-xs font-semibold tabular-nums text-white"
              >
                {entry}
              </span>
            ) : (
              <Link
                key={entry}
                href={hrefFor(entry)}
                aria-label={`Go to page ${entry}`}
                className="grid min-h-9 min-w-9 place-items-center rounded-lg border border-line bg-white px-2.5 text-xs font-semibold tabular-nums text-ink transition-colors hover:border-brand/45 hover:bg-brand-soft/40 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                {entry}
              </Link>
            ),
          )}
        </div>

        <span className="px-2 text-xs font-medium tabular-nums text-muted sm:hidden">
          {page} / {pages}
        </span>

        {page < pages ? (
          <ButtonLink variant="secondary" href={hrefFor(page + 1)} className="min-h-9 px-3 text-xs">
            Next
            <ChevronRight className="size-3.5" aria-hidden />
          </ButtonLink>
        ) : (
          <span
            aria-disabled="true"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-surface/60 px-3 text-xs font-semibold text-muted/60"
          >
            Next
            <ChevronRight className="size-3.5" aria-hidden />
          </span>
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

