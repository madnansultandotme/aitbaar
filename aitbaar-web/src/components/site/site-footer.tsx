import Link from "next/link";
import { Brand } from "@/components/ui";
import { registrationOpen } from "@/lib/auth/registration";
import { getSiteNav } from "./nav-model";
import { getSiteState } from "./site-state";

interface Props {
  /** full: link columns (landing). compact: one row of links. minimal: a single line of text. */
  variant?: "full" | "compact" | "minimal";
}

const link = "text-muted hover:text-ink";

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
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 text-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Brand />
            <p className="mt-2 text-xs text-muted">Participation you can trust.</p>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/" className={link}>Home</Link>
            <Link href="/certificates" className={link}>{portalLabel}</Link>
            <Link href="/verify" className={link}>Verify a certificate</Link>
            <Link href="/auth/login" className={link}>Organizer sign in</Link>
          </nav>
          <p className="text-xs text-muted">© Zeppelin Labs</p>
        </div>
      </footer>
    );
  }

  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Brand />
          <p className="mt-3 max-w-xs text-muted">
            Event attendance, self-service certificates and public verification.
          </p>
        </div>
        <nav aria-label="Product">
          <p className="font-semibold">Product</p>
          <ul className="mt-3 space-y-2">
            <li><Link href="/#how-it-works" className={link}>How it works</Link></li>
            <li><Link href="/#features" className={link}>Features</Link></li>
            <li><Link href="/#verification" className={link}>Verification</Link></li>
          </ul>
        </nav>
        <nav aria-label="Participants">
          <p className="font-semibold">Participants</p>
          <ul className="mt-3 space-y-2">
            <li><Link href="/certificates" className={link}>{portalLabel}</Link></li>
            <li><Link href="/leaderboard" className={link}>Community leaderboard</Link></li>
            <li><Link href="/verify" className={link}>Verify a certificate</Link></li>
          </ul>
        </nav>
        <nav aria-label="Organizers">
          <p className="font-semibold">Organizers</p>
          <ul className="mt-3 space-y-2">
            <li><Link href="/auth/login" className={link}>Sign in</Link></li>
            {open && <li><Link href="/auth/register" className={link}>Create an account</Link></li>}
            <li><Link href="/auth/forgot-password" className={link}>Reset password</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-muted">
          <p>Participation you can trust.</p>
          <p>© Zeppelin Labs</p>
        </div>
      </div>
    </footer>
  );
}
