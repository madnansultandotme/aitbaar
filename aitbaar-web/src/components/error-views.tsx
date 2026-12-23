"use client";

import Link from "next/link";
import { Button, ButtonLink } from "@/components/ui";

/** Shown by error boundaries. Never displays the underlying error. */
export function ErrorView({ reset, homeHref, homeLabel }: { reset: () => void; homeHref: string; homeLabel: string }) {
  return (
    <div className="mx-auto max-w-md rounded-lg border border-line bg-white p-6 text-center">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted">This page could not be loaded. Try again, or go back and start over.</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <ButtonLink variant="secondary" href={homeHref}>{homeLabel}</ButtonLink>
      </div>
    </div>
  );
}

export function NotFoundView({ homeHref, homeLabel, extra }: { homeHref: string; homeLabel: string; extra?: { href: string; label: string } }) {
  return (
    <div className="mx-auto max-w-md rounded-lg border border-line bg-white p-6 text-center">
      <p className="text-sm font-semibold tracking-wide text-brand uppercase">404</p>
      <h1 className="mt-1 text-xl font-semibold">Page not found</h1>
      <p className="mt-2 text-sm text-muted">The page you are looking for does not exist or you do not have access to it.</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <ButtonLink href={homeHref}>{homeLabel}</ButtonLink>
        {extra && (
          <Link href={extra.href} className="inline-flex min-h-10 items-center px-2 text-sm font-medium text-brand underline">
            {extra.label}
          </Link>
        )}
      </div>
    </div>
  );
}
