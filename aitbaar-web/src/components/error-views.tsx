"use client";

import Link from "next/link";
import { Button, ButtonLink } from "@/components/ui";
import { EmptyStateIllustration } from "@/components/visual";

/** Shown by error boundaries. Never displays the underlying error. */
export function ErrorView({ reset, homeHref, homeLabel }: { reset: () => void; homeHref: string; homeLabel: string }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-line bg-white p-8 text-center aitbaar-card-shadow">
      <EmptyStateIllustration variant="error" />
      <h1 className="mt-4 text-xl font-bold tracking-tight text-ink">Something went wrong</h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        This page could not be loaded. Try again, or return to the previous page to continue.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <ButtonLink variant="secondary" href={homeHref}>{homeLabel}</ButtonLink>
      </div>
    </div>
  );
}

export function NotFoundView({ homeHref, homeLabel, extra }: { homeHref: string; homeLabel: string; extra?: { href: string; label: string } }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-line bg-white p-8 text-center aitbaar-card-shadow">
      <EmptyStateIllustration variant="error" />
      <p className="mt-4 text-xs font-semibold tracking-[0.14em] text-brand uppercase">404</p>
      <h1 className="mt-1 text-xl font-bold tracking-tight text-ink">Page not found</h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        The page you are looking for does not exist or you do not have access to it.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <ButtonLink href={homeHref}>{homeLabel}</ButtonLink>
        {extra && (
          <Link href={extra.href} className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-brand underline hover:text-brand-hover">
            {extra.label}
          </Link>
        )}
      </div>
    </div>
  );
}
