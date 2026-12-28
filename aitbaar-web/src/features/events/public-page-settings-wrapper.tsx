"use client";

import { useState } from "react";
import type { Event } from "@/generated/prisma/client";
import { PublicPageSettings } from "./public-page-settings";

export function PublicPageSettingsWrapper({ initialEvent }: { initialEvent: Event }) {
  const [event, setEvent] = useState(initialEvent);

  const handleUpdate = async (data: Partial<Event>) => {
    if ("heroImage" in data || "eventLogoUrl" in data) {
      setEvent((current) => ({ ...current, ...data }));
      return;
    }

    const res = await fetch(`/api/events/${event.id}/public-settings`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      const result = await res.json().catch(() => null);
      throw new Error(typeof result?.error === "string" ? result.error : "Failed to update settings");
    }

    const updated = (await res.json()) as Partial<Event>;
    setEvent((current) => ({ ...current, ...updated }));
  };

  return <PublicPageSettings event={event} onUpdate={handleUpdate} />;
}
