import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Badge, Brand } from "@/components/ui";
import { SignOutButton } from "@/features/auth/forms";
import type { AuthUser } from "@/lib/auth/authorization";
import { DashboardNav } from "./dashboard-nav";
import { getDashboardNav, ROLE_LABEL } from "./nav-model";

const footerLink = "text-muted hover:text-ink";

function initialsFor(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "A";
}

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
  const initials = initialsFor(user.name);
  return (
    <div className="flex min-h-screen flex-col bg-surface md:flex-row">
      <aside className="shrink-0 border-b border-line bg-white md:sticky md:top-0 md:flex md:h-screen md:w-64 md:flex-col md:overflow-y-auto md:border-r md:border-b-0">
        <div className="flex items-center justify-between gap-3 px-5 py-4 md:border-b md:border-line/70">
          <Brand />
          <div className="flex items-center gap-2 md:hidden">
            <Badge tone="brand">{ROLE_LABEL[user.role]}</Badge>
            <SignOutButton className="min-h-9 px-3" />
          </div>
        </div>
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
          <div className="mb-3 rounded-xl border border-line/80 bg-surface p-3">
            <div className="flex items-center gap-2.5">
              <span
                className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white"
                aria-hidden
              >
                {initials}
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">{user.name}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
              </div>
            </div>
            <div className="mt-2.5">
              <Badge tone="brand" dot>{ROLE_LABEL[user.role]}</Badge>
            </div>
          </div>
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="mb-1 flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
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
        <footer className="border-t border-line/80 bg-white/60 px-4 py-4 md:px-8">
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
