import { CheckCircle2, FileEdit, Globe, Lock, XCircle } from "lucide-react";
import { Badge } from "@/components/ui";
import { EVENT_STATUS_LABEL } from "./state";
import type { EventStatus } from "@/generated/prisma/client";

const META: Record<
  EventStatus,
  {
    tone: "neutral" | "ok" | "warn" | "bad" | "brand";
    icon?: typeof Globe;
    pulse?: boolean;
  }
> = {
  DRAFT: { tone: "neutral", icon: FileEdit },
  PUBLISHED: { tone: "brand", icon: Globe },
  ONGOING: { tone: "brand", pulse: true },
  ATTENDANCE_OPEN: { tone: "ok", pulse: true },
  ATTENDANCE_CLOSED: { tone: "warn", icon: Lock },
  COMPLETED: { tone: "neutral", icon: CheckCircle2 },
  CANCELLED: { tone: "bad", icon: XCircle },
};

export function EventStatusBadge({ status }: { status: EventStatus }) {
  const { tone, icon: Icon, pulse } = META[status];
  return (
    <Badge tone={tone} pulse={pulse}>
      {Icon && <Icon className="size-3 shrink-0" aria-hidden />}
      {EVENT_STATUS_LABEL[status]}
    </Badge>
  );
}
