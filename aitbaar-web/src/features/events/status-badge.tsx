import { Badge } from "@/components/ui";
import { EVENT_STATUS_LABEL } from "./state";
import type { EventStatus } from "@/generated/prisma/client";

const TONE: Record<EventStatus, "neutral" | "ok" | "warn" | "bad" | "brand"> = {
  DRAFT: "neutral",
  PUBLISHED: "brand",
  ONGOING: "brand",
  ATTENDANCE_OPEN: "ok",
  ATTENDANCE_CLOSED: "warn",
  COMPLETED: "neutral",
  CANCELLED: "bad",
};

export function EventStatusBadge({ status }: { status: EventStatus }) {
  return <Badge tone={TONE[status]}>{EVENT_STATUS_LABEL[status]}</Badge>;
}
