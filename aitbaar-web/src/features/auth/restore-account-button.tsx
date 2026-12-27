"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui";

export function RestoreAccountButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function restore() {
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/account/restore", { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setPending(false);
        return setError(data?.error || "Could not restore your account. Try again.");
      }
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Could not restore your account. Try again.");
      setPending(false);
    }
  }

  return (
    <>
      <Button onClick={restore} disabled={pending}>
        {pending ? "Restoring…" : "Restore my account"}
      </Button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </>
  );
}
