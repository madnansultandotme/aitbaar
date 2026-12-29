import Image from "next/image";
import { ShieldCheck } from "lucide-react";
import { HeroParallaxFrame } from "./motion";

/**
 * Art-directed landing hero composition featuring our custom editorial gathering photograph.
 * Frame blends seamlessly with the hero canvas without heavy card borders or distracting chrome.
 */
export function HeroVisual({ className = "" }: { className?: string }) {
  return (
    <HeroParallaxFrame className={`relative ${className}`}>
      <figure className="relative overflow-hidden rounded-2xl border border-line/80 bg-white p-2 aitbaar-card-shadow-lg">
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-surface">
          <Image
            src="/images/hero-gathering.jpg"
            alt="Community members gathered in a sunlit minimalist hall around a speaker stage during a workshop"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 52vw"
            className="object-cover object-[center_42%]"
          />
          {/* Subtle bottom-left reading scrim only behind the caption badge */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-ink/45 via-ink/10 to-transparent"
          />
          <figcaption className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/95 px-3 py-1.5 text-xs font-semibold text-ink shadow-xs">
              <ShieldCheck className="size-3.5 text-brand" aria-hidden />
              Verified attendance record
            </span>
          </figcaption>
        </div>
      </figure>
    </HeroParallaxFrame>
  );
}
