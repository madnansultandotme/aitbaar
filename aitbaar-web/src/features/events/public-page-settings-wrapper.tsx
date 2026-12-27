"use client";

import { useState } from "react";
import type { Event } from "@/generated/prisma/client";
import { PublicPageSettings } from "./public-page-settings";

export function PublicPageSettingsWrapper({ initialEvent }: { initialEvent: Event }) {
  const [event, setEvent] = useState(initialEvent);

  const handleUpdate = async (data: Partial<Event>) => {
    const res = await fetch(`/api/events/${event.id}/public-settings`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      throw new Error("Failed to update settings");
    }

    const updated = await res.json();
    setEvent(updated);
  };

  return <PublicPageSettings event={event} onUpdate={handleUpdate} />;
}
