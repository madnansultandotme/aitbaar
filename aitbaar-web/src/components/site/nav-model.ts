export interface NavLink {
  href: string;
  label: string;
}

export interface NavAction extends NavLink {
  primary?: boolean;
}

export interface SiteNavInput {
  /** Dashboard of the signed-in staff member (/organizer or /admin), or null when signed out. */
  dashboardHref: string | null;
  /** A participant has verified their email in the certificate portal. */
  hasParticipantSession: boolean;
  registrationOpen: boolean;
  /** Landing page: show in-page section anchors. */
  landing: boolean;
}

/** What the public header shows. Pure, so the conditional rules can be tested. */
export function getSiteNav(input: SiteNavInput): { links: NavLink[]; actions: NavAction[] } {
  const portal: NavLink = {
    href: "/certificates",
    label: input.hasParticipantSession ? "My certificates" : "Get my certificate",
  };

  const links: NavLink[] = input.landing
    ? [
        { href: "#upcoming-events", label: "Explore events" },
        { href: "#how-it-works", label: "How it works" },
        { href: "#verification", label: "Verification" },
        { href: "/leaderboard", label: "Community" },
        portal,
      ]
    : [
        { href: "/events", label: "Explore events" },
        { href: "/leaderboard", label: "Community" },
        portal,
        { href: "/verify", label: "Verify certificate" },
      ];

  // An attendee who has verified their email is not an organizer: do not push organizer sign-up at them.
  const actions: NavAction[] = input.dashboardHref
    ? [{ href: input.dashboardHref, label: "Dashboard", primary: true }]
    : input.hasParticipantSession
      ? [{ href: "/auth/login", label: "Organizer sign in" }]
      : [
          { href: "/auth/login", label: "Sign in" },
          ...(input.registrationOpen ? [{ href: "/auth/register", label: "Create account", primary: true }] : []),
        ];

  return { links, actions };
}
