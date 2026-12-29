import Link from "next/link";
import { Brand, ButtonLink } from "@/components/ui";
import { MobileNav } from "./mobile-nav";
import { getSiteNav } from "./nav-model";
import { getSiteState } from "./site-state";

interface Props {
  /**
   * full: navigation plus sign-in or dashboard actions (landing, certificate portal, verification).
   * minimal: brand and one optional link only. Used where extra choices would get in the way
   * (attendance check-in on a phone, sign-in forms). Minimal never touches the session.
   */
  variant?: "full" | "minimal";
  /** Landing page: link to its in-page sections. */
  landing?: boolean;
  /** Right-hand link for the minimal variant. */
  action?: { href: string; label: string };
}

export async function SiteHeader({ variant = "full", landing = false, action }: Props) {
  if (variant === "minimal") {
    return (
      <header className="border-b border-line/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Brand />
          {action && (
            <Link
              href={action.href}
              className="rounded-lg px-3 py-1.5 text-sm font-semibold text-brand transition-colors hover:bg-brand-soft"
            >
              {action.label}
            </Link>
          )}
        </div>
      </header>
    );
  }

  const state = await getSiteState();
  const { links, actions } = getSiteNav({
    dashboardHref: state.dashboardHref,
    hasParticipantSession: state.hasParticipantSession,
    registrationOpen: state.registrationOpen,
    landing,
  });

  return (
    <header className="sticky top-0 z-20 border-b border-line/80 bg-white/95 backdrop-blur-md">
      <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 lg:px-8 xl:gap-6">
        <div className="flex min-w-0 items-center gap-3">
          <Brand />
          <span aria-hidden="true" className="hidden h-8 w-px bg-line sm:block" />
          <p className="hidden max-w-36 text-[10px] font-semibold uppercase leading-4 tracking-[0.12em] text-muted sm:block">
            Events · attendance · certificates
          </p>
        </div>
        <nav aria-label="Primary navigation" className="hidden items-center gap-0.5 text-sm font-medium xl:flex">
          {links.map((l) => {
            const isDiscoveryLink = landing && l.href === "#upcoming-events";
            return (
              <Link
                key={l.href}
                href={l.href}
                className={
                  isDiscoveryLink
                    ? "rounded-lg bg-brand-soft px-3 py-2 font-semibold text-brand transition-colors hover:bg-brand-border/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    : "rounded-lg px-3 py-2 text-muted transition-colors hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                }
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
        <div className="hidden items-center gap-2 xl:flex">
          {state.user && (
            <span className="mr-1 max-w-40 truncate rounded-full bg-surface px-3 py-1 text-xs font-medium text-muted">
              {state.user.name}
            </span>
          )}
          {actions.map((a) => (
            <ButtonLink key={a.href} href={a.href} variant={a.primary ? "primary" : "ghost"}>
              {a.label}
            </ButtonLink>
          ))}
        </div>
        <MobileNav links={links} actions={actions} />
      </div>
    </header>
  );
}
