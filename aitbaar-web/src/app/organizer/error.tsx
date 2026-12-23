"use client";

import { ErrorView } from "@/components/error-views";

export default function OrganizerError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // The message is never shown. Details stay in server logs (identified by the digest).
  void error;
  return <ErrorView reset={reset} homeHref="/organizer" homeLabel="Back to dashboard" />;
}
