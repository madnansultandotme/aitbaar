"use client";

import { Brand } from "@/components/ui";
import { ErrorView } from "@/components/error-views";

export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // The message is never shown. Details stay in server logs (identified by the digest).
  void error;
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl items-center px-4 py-3">
          <Brand />
        </div>
      </header>
      <main id="main-content" className="flex-1 px-4 py-12">
        <ErrorView reset={reset} homeHref="/" homeLabel="Go to home" />
      </main>
      <footer className="border-t border-line bg-white py-4 text-center text-xs text-muted">
        Aitbaar · Participation you can trust · A Zeppelin Labs product
      </footer>
    </div>
  );
}
