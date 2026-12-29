import Link from "next/link";
import { Brand } from "@/components/ui";
import { registrationOpen } from "@/lib/auth/registration";
import { getSiteNav } from "./nav-model";
import { getSiteState } from "./site-state";

interface Props {
  /** full: link columns (landing). compact: one row of links. minimal: a single line of text. */
  variant?: "full" | "compact" | "minimal";
}

const link = "text-muted transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand";

export async function SiteFooter({ variant = "compact" }: Props) {
  if (variant === "minimal") {
    return (
      <footer className="border-t border-line bg-white py-4 text-center text-xs text-muted">
        Aitbaar · Participation you can trust · A Zeppelin Labs product
      </footer>
    );
  }

  const open = registrationOpen();
  // Same label rule as the header, so the two never disagree.
  const portalLabel = getSiteNav({
    dashboardHref: null,
    hasParticipantSession: (await getSiteState()).hasParticipantSession,
    registrationOpen: open,
    landing: false,
  }).links[0].label;

  if (variant === "compact") {
    return (
      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 text-sm sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <div>
            <Brand />
            <p className="mt-2 text-xs text-muted">Discover events. Verify your participation.</p>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-5 gap-y-3">
            <Link href="/events" className={link}>Explore events</Link>
            <Link href="/certificates" className={link}>{portalLabel}</Link>
            <Link href="/verify" className={link}>Verify certificate</Link>
            <Link href="/auth/login" className={link}>Organizer sign in</Link>
          </nav>
          <p className="text-xs text-muted">© Zeppelin Labs</p>
        </div>
      </footer>
    );
  }

  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-8">
        <div>
          <Brand />
          <p className="mt-3 max-w-sm leading-6 text-muted">
            One place to discover events, record verified attendance, and share certificates people can trust.
          </p>
        </div>
        <nav aria-label="Explore Aitbaar">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink">Explore</h2>
          <ul className="mt-4 space-y-3">
            <li><Link href="/events" className={link}>Upcoming events</Link></li>
            <li><Link href="/#how-it-works" className={link}>How it works</Link></li>
            <li><Link href="/#features" className={link}>Platform features</Link></li>
          </ul>
        </nav>
        <nav aria-label="Participant tools">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink">Participants</h2>
          <ul className="mt-4 space-y-3">
            <li><Link href="/certificates" className={link}>{portalLabel}</Link></li>
            <li><Link href="/verify" className={link}>Verify a certificate</Link></li>
            <li><Link href="/leaderboard" className={link}>Community leaderboard</Link></li>
          </ul>
        </nav>
        <nav aria-label="Organizer tools">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink">Organizers</h2>
          <ul className="mt-4 space-y-3">
            <li><Link href="/auth/login" className={link}>Sign in</Link></li>
            {open && <li><Link href="/auth/register" className={link}>Create an account</Link></li>}
            <li><Link href="/auth/forgot-password" className={link}>Reset password</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-muted lg:px-8">
          <p>© Zeppelin Labs · Participation you can trust.</p>
          <nav aria-label="Legal" className="flex gap-5">
            <Link href="/privacy" className={link}>Privacy</Link>
            <Link href="/terms" className={link}>Terms</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
