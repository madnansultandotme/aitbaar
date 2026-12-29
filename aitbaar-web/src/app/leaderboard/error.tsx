"use client";

import { Button } from "@/components/ui";

export default function LeaderboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main-content" className="mx-auto flex min-h-screen w-full max-w-3xl items-center px-4 py-12">
      <section role="alert" className="w-full rounded-xl border border-line bg-white p-6 sm:p-8">
        <h1 className="text-xl font-semibold text-ink">The leaderboard couldn’t load</h1>
        <p className="mt-2 text-sm text-muted">Please try again. If the problem continues, come back in a little while.</p>
        <Button className="mt-5" onClick={reset}>Try again</Button>
      </section>
    </main>
  );
}
