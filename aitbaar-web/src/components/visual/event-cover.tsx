import type { EventCategory } from "@/generated/prisma/client";
import { EventVisualFallback } from "./illustrations";

/**
 * Aspect-locked event cover that displays the event's real photograph when present
 * and falls back gracefully to a curated, category-aware geometric visual otherwise.
 */
export function EventCover({
  src,
  alt = "",
  category,
  date,
  aspect = "aspect-[16/10]",
  priority = false,
  className = "",
  children,
}: {
  src?: string | null;
  alt?: string;
  category: EventCategory;
  date?: Date | string;
  aspect?: string;
  priority?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={`relative w-full overflow-hidden bg-surface ${aspect} ${className}`}>
      {src ? (
        <img
          src={src}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          className="h-full w-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.025]"
        />
      ) : (
        <EventVisualFallback category={category} date={date} />
      )}
      {children}
    </div>
  );
}
