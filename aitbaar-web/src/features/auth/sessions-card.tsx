"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Monitor } from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";
import { Button, Card, Notice } from "@/components/ui";

interface SessionItem {
  id: string;
  userAgent?: string | null;
  createdAt: Date;
  current: boolean;
}

export function SessionsCard({ sessions }: { sessions: SessionItem[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  async function revokeSession(sessionId: string) {
    setError(null);
    setMessage(null);
    setPending(sessionId);
    const { error } = await authClient.revokeSession({ token: sessionId });
    setPending(null);
    if (error) return setError("Could not revoke that session. Try again.");
    setMessage("Session revoked.");
    router.refresh();
  }

  async function revokeAllOthers() {
    setError(null);
    setMessage(null);
    setPending("all");
    const { error } = await authClient.revokeOtherSessions();
    setPending(null);
    if (error) return setError("Could not revoke sessions. Try again.");
    setMessage("All other sessions have been signed out.");
    router.refresh();
  }

  const others = sessions.filter((s) => !s.current);

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Monitor className="size-5 text-brand" aria-hidden />
          <h2 className="text-base font-semibold">Active sessions</h2>
        </div>
        {others.length > 0 && (
          <Button variant="ghost" className="text-xs" onClick={revokeAllOthers} disabled={Boolean(pending)}>
            {pending === "all" ? "Revoking…" : "Sign out all others"}
          </Button>
        )}
      </div>
      {error && <Notice tone="bad">{error}</Notice>}
      {message && <Notice tone="ok">{message}</Notice>}
      <ul className="mt-4 space-y-3">
        {sessions.map((session) => (
          <li key={session.id} className="flex items-start justify-between gap-3 rounded-lg border border-line/80 bg-surface p-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">
                {session.userAgent || "Unknown device"}
                {session.current && <span className="ml-2 text-muted">(This device)</span>}
              </p>
              <p className="text-xs text-muted">Active since {new Date(session.createdAt).toLocaleDateString()}</p>
            </div>
            {!session.current && (
              <Button
                variant="ghost"
                className="text-xs"
                onClick={() => revokeSession(session.id)}
                disabled={pending === session.id}
              >
                {pending === session.id ? "Revoking…" : "Revoke"}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {sessions.length === 1 && <p className="mt-4 text-sm text-muted">This is your only active session.</p>}
    </Card>
  );
}
