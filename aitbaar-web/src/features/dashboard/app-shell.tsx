import Link from "next/link";
import { ExternalLink, Settings } from "lucide-react";
import { Badge, Brand, cx } from "@/components/ui";
import { Avatar } from "@/components/avatar";
import { SignOutButton } from "@/features/auth/forms";
import type { AuthUser } from "@/lib/auth/authorization";
import { DashboardNav } from "./dashboard-nav";
import { getAreaSwitch, getDashboardNav, ROLE_LABEL, settingsPathFor, type DashboardArea } from "./nav-model";

const footerLink = "text-muted hover:text-ink";

/** Attending / Hosting switch for members (the admin has a single area, so it gets none). */
function AreaSwitch({ user, area }: { user: AuthUser; area: DashboardArea }) {
  const options = getAreaSwitch(user.role, area);
  if (options.length === 0) return null;
  return (
    <nav aria-label="Area" className="px-3 pb-3 md:pt-4 md:pb-0">
      <div className="grid grid-cols-2 gap-1 rounded-full border border-line bg-surface p-1 shadow-sm">
        {options.map((o) => (
          <Link
            key={o.href}
            href={o.href}
            prefetch={true}
            aria-current={o.active ? "page" : undefined}
            className={cx(
              "flex min-h-9 items-center justify-center rounded-full px-3 text-sm font-semibold transition-all duration-200",
              o.active 
                ? "bg-white text-brand shadow-md scale-105" 
                : "text-muted hover:text-ink hover:bg-white/50 hover:scale-105 active:scale-100",
            )}
          >
            {o.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

/** Frame shared by the member areas (Attending, Hosting) and the platform admin area. */
export function AppShell({
  user,
  area,
  extraLinks = [],
  children,
}: {
  user: AuthUser;
  area: DashboardArea;
  /** Links shown under the account block, such as the organizer's own public page. */
  extraLinks?: { href: string; label: string }[];
  children: React.ReactNode;
}) {
  const items = getDashboardNav(area);
  const links = [...extraLinks, { href: "/", label: "Public site" }];
  const settingsHref = settingsPathFor(user.role);
  return (
    <div className="flex min-h-screen flex-col bg-surface md:flex-row">
      <aside className="shrink-0 border-b border-line bg-white md:sticky md:top-0 md:flex md:h-screen md:w-64 md:flex-col md:overflow-y-auto md:border-r md:border-b-0">
        <div className="flex items-center justify-between gap-3 px-5 py-4 md:border-b md:border-line/70">
          <Brand />
          <div className="flex items-center gap-2 md:hidden">
            <Link href={settingsHref} aria-label="Account settings" className="rounded-full">
              <Avatar name={user.name} image={user.image} size="sm" />
            </Link>
            <SignOutButton className="min-h-9 px-3" />
          </div>
        </div>
        <AreaSwitch user={user} area={area} />
        <div className="md:py-4">
          <DashboardNav items={items} />
        </div>
        {/* On small screens the account block is hidden, so its links (such as the public page) live here. */}
        <div className="flex flex-wrap gap-x-4 gap-y-1 px-5 pb-3 text-sm md:hidden">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="inline-flex min-h-9 items-center gap-1.5 font-medium text-muted hover:text-brand"
            >
              <ExternalLink className="size-4" aria-hidden /> {l.label}
            </Link>
          ))}
        </div>
        <div className="hidden border-t border-line/80 p-4 text-sm md:mt-auto md:block">
          <div className="group mb-3 rounded-xl border border-line/80 bg-surface p-3 transition-all duration-200 hover:border-brand/30 hover:shadow-sm">
            <div className="flex items-center gap-2.5">
              <div className="shrink-0 transition-transform duration-200 group-hover:scale-105">
                <Avatar name={user.name} image={user.image} />
              </div>
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">{user.name}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
              </div>
            </div>
            <div className="mt-2.5">
              <Badge tone="brand" dot>{ROLE_LABEL(user.role)}</Badge>
            </div>
          </div>
          <Link
            href={settingsHref}
            prefetch={false}
            className="group mb-1 flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-muted transition-all duration-200 hover:bg-surface hover:text-ink hover:pl-3"
          >
            <Settings className="size-4 transition-transform duration-200 group-hover:rotate-90" aria-hidden /> 
            <span className="relative">
              Account settings
              <span className="absolute bottom-0 left-0 h-[1px] w-0 bg-brand transition-all duration-300 group-hover:w-full" />
            </span>
          </Link>
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="group mb-1 flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-muted transition-all duration-200 hover:bg-surface hover:text-ink hover:pl-3"
            >
              <ExternalLink className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden /> 
              <span className="relative">
                {l.label}
                <span className="absolute bottom-0 left-0 h-[1px] w-0 bg-brand transition-all duration-300 group-hover:w-full" />
              </span>
            </Link>
          ))}
          <SignOutButton />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <main id="main-content" className="flex-1 px-4 py-6 md:px-8 md:py-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
        <footer className="border-t border-line/80 bg-white px-4 py-4 md:px-8">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-muted">
            <p>Built with ❤️ for Zeppelin Student Builders by Zeppelin Labs</p>
            <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-1">
              <Link href="/" className={footerLink}>Public site</Link>
              <Link href="/verify" className={footerLink}>Verify a certificate</Link>
              <Link href="/privacy" className={footerLink}>Privacy</Link>
              <Link href="/terms" className={footerLink}>Terms</Link>
            </nav>
          </div>
        </footer>
      </div>
    </div>
  );
}
