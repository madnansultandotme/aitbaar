"use client";

import { ErrorView } from "@/components/error-views";

export default function PlatformAdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // The message is never shown. Details stay in server logs (identified by the digest).
  void error;
  return <ErrorView reset={reset} homeHref="/admin" homeLabel="Back to overview" />;
}
