import { cx } from "@/components/ui";
import { initialsOf, safeAvatarUrl } from "@/lib/avatar";

const SIZES = {
  sm: "size-7 text-[10px]",
  md: "size-9 text-xs",
  lg: "size-16 text-lg",
  xl: "size-24 text-2xl",
} as const;

/**
 * A profile photo, or the person's initials when there is none. Only photos the app uploaded
 * (our own /avatars/ URLs) are ever rendered; anything else falls back to initials.
 */
export function Avatar({
  name,
  image,
  size = "md",
  className,
  decorative = true,
}: {
  name: string;
  image: string | null | undefined;
  size?: keyof typeof SIZES;
  className?: string;
  /** Next to the person's name the photo adds nothing for screen readers, so it is hidden by default. */
  decorative?: boolean;
}) {
  const src = safeAvatarUrl(image);
  const base = cx("inline-grid shrink-0 place-items-center overflow-hidden rounded-full", SIZES[size], className);
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={decorative ? "" : `Photo of ${name}`} className={cx(base, "bg-surface object-cover")} loading="lazy" />
    );
  }
  return (
    <span className={cx(base, "bg-brand font-bold text-white")} aria-hidden={decorative || undefined} role={decorative ? undefined : "img"} aria-label={decorative ? undefined : name}>
      {initialsOf(name)}
    </span>
  );
}
