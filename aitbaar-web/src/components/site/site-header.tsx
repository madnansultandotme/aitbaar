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
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Brand />
          {action && (
            <Link href={action.href} className="text-sm font-medium text-brand underline">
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
    <header className="sticky top-0 z-20 border-b border-line bg-white">
      <div className="relative mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Brand />
        <nav aria-label="Primary" className="hidden items-center gap-6 text-sm font-medium md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="text-muted hover:text-ink">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          {state.user && <span className="mr-1 max-w-40 truncate text-sm text-muted">{state.user.name}</span>}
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
