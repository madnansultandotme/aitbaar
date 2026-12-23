import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Badge, Brand } from "@/components/ui";
import { SignOutButton } from "@/features/auth/forms";
import type { AuthUser } from "@/lib/auth/authorization";
import { DashboardNav } from "./dashboard-nav";
import { getDashboardNav, ROLE_LABEL } from "./nav-model";

const footerLink = "text-muted hover:text-ink";

/** Frame shared by the organizer dashboard and the platform admin area. */
export function AppShell({
  user,
  extraLinks = [],
  children,
}: {
  user: AuthUser;
  /** Links shown under the account block, such as the organizer's own public page. */
  extraLinks?: { href: string; label: string }[];
  children: React.ReactNode;
}) {
  const items = getDashboardNav(user.role);
  const links = [...extraLinks, { href: "/", label: "Public site" }];
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="shrink-0 border-b border-line bg-surface md:sticky md:top-0 md:flex md:h-screen md:w-60 md:flex-col md:overflow-y-auto md:border-r md:border-b-0">
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <Brand />
          <div className="flex items-center gap-2 md:hidden">
            <Badge tone="brand">{ROLE_LABEL[user.role]}</Badge>
            <SignOutButton className="min-h-9 px-3" />
          </div>
        </div>
        <DashboardNav items={items} />
        {/* On small screens the account block is hidden, so its links (such as the public page) live here. */}
        <div className="flex flex-wrap gap-x-4 gap-y-1 px-5 pb-3 text-sm md:hidden">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="inline-flex min-h-9 items-center gap-1.5 text-muted underline hover:text-ink">
              <ExternalLink className="size-4" aria-hidden /> {l.label}
            </Link>
          ))}
        </div>
        <div className="hidden border-t border-line p-4 text-sm md:mt-auto md:block">
          <p className="truncate font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted">{user.email}</p>
          <div className="mt-2 mb-3">
            <Badge tone="brand">{ROLE_LABEL[user.role]}</Badge>
          </div>
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="mb-1 flex min-h-9 items-center gap-2 rounded-md px-2 text-sm text-muted hover:bg-white hover:text-ink"
            >
              <ExternalLink className="size-4" aria-hidden /> {l.label}
            </Link>
          ))}
          <SignOutButton />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <main id="main-content" className="flex-1 px-4 py-6 md:px-8 md:py-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
        <footer className="border-t border-line px-4 py-4 md:px-8">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-muted">
            <p>Aitbaar · Participation you can trust · A Zeppelin Labs product</p>
            <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-1">
              <Link href="/" className={footerLink}>Public site</Link>
              <Link href="/certificates" className={footerLink}>Participant portal</Link>
              <Link href="/verify" className={footerLink}>Verify a certificate</Link>
            </nav>
          </div>
        </footer>
      </div>
    </div>
  );
}
