"use client";

import { Trash2 } from "lucide-react";
import { ActionButton } from "@/components/client";
import { removeParticipantAction } from "@/features/events/actions";

interface RemoveParticipantButtonProps {
  eventId: string;
  registrationId: string;
  participantName: string;
}

export function RemoveParticipantButton({ eventId, registrationId, participantName }: RemoveParticipantButtonProps) {
  return (
    <ActionButton
      variant="ghost"
      className="min-h-8 px-2 text-xs text-bad hover:bg-red-50"
      action={() => removeParticipantAction(eventId, registrationId)}
      confirm={`Remove ${participantName} from this event? This will delete their registration, attendance records, and certificates. This cannot be undone.`}
      aria-label={`Remove ${participantName}`}
    >
      <Trash2 className="size-4" />
    </ActionButton>
  );
}
