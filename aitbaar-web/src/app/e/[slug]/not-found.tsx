import Link from "next/link";
import { Calendar } from "lucide-react";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";

export default function EventNotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="max-w-md text-center">
          <div className="mx-auto mb-6 flex size-16 items-center justify-center rounded-full bg-surface">
            <Calendar className="size-8 text-muted" />
          </div>
          <h1 className="mb-3 text-2xl font-bold text-ink">Event not found</h1>
          <p className="mb-6 text-muted">
            This event doesn't exist, isn't public yet, or has been removed by the organizer.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-lg bg-brand px-5 py-2.5 font-semibold text-white transition-colors hover:bg-brand/90"
            >
              Discover events near you
            </Link>
            <Link
              href="/verify"
              className="inline-flex items-center justify-center rounded-lg border border-line bg-white px-5 py-2.5 font-semibold text-ink transition-colors hover:bg-surface"
            >
              Verify a certificate
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
