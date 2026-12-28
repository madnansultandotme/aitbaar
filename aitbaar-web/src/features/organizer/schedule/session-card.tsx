"use client";

import { useState } from "react";
import type { SessionWithSpeakers } from "@/lib/services/session.service";
import { Button } from "@/components/ui";
import { Edit2, Trash2, Clock, MapPin } from "lucide-react";
import { toast } from "sonner";

interface SessionCardProps {
  session: SessionWithSpeakers;
  onEdit: () => void;
  onDelete: (sessionId: string, dayId: string) => void;
}

const SESSION_TYPE_LABELS: Record<string, string> = {
  KEYNOTE: "Keynote",
  PANEL: "Panel",
  WORKSHOP: "Workshop",
  TALK: "Talk",
  NETWORKING: "Networking",
  BREAK: "Break",
  OPENING: "Opening",
  CLOSING: "Closing",
};

const SESSION_TYPE_COLORS: Record<string, string> = {
  KEYNOTE: "bg-purple-100 text-purple-800",
  PANEL: "bg-blue-100 text-blue-800",
  WORKSHOP: "bg-green-100 text-green-800",
  TALK: "bg-orange-100 text-orange-800",
  NETWORKING: "bg-pink-100 text-pink-800",
  BREAK: "bg-gray-100 text-gray-800",
  OPENING: "bg-yellow-100 text-yellow-800",
  CLOSING: "bg-red-100 text-red-800",
};

export function SessionCard({ session, onEdit, onDelete }: SessionCardProps) {
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (!confirm(`Delete "${session.title}"?`)) {
      return;
    }

    setIsDeleting(true);
    try {
      const res = await fetch(`/api/sessions/${session.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to delete session");
      }

      onDelete(session.id, session.dayId);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete session");
      setIsDeleting(false);
    }
  };

  return (
    <div className="group flex items-start gap-4 rounded-lg border bg-white p-4 transition-shadow hover:shadow-md">
      <div className="flex-1 min-w-0">
        <div className="mb-2 flex items-start gap-2">
          <span
            className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
              SESSION_TYPE_COLORS[session.type] || "bg-gray-100 text-gray-800"
            }`}
          >
            {SESSION_TYPE_LABELS[session.type] || session.type}
          </span>
          <h3 className="flex-1 font-semibold">{session.title}</h3>
        </div>

        <div className="mb-2 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <div className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            <span>
              {session.startTime} - {session.endTime}
            </span>
          </div>
          {session.location && (
            <div className="flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              <span>{session.location}</span>
            </div>
          )}
        </div>

        {session.description && (
          <p className="mb-2 text-sm text-muted-foreground line-clamp-2">
            {session.description}
          </p>
        )}

        {session.speakers.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {session.speakers.map(({ speaker }) => (
              <div
                key={speaker.id}
                className="flex items-center gap-2 rounded-full bg-surface px-3 py-1 text-xs"
              >
                {speaker.photoUrl && (
                  <img
                    src={speaker.photoUrl}
                    alt={speaker.name}
                    className="h-5 w-5 rounded-full object-cover"
                  />
                )}
                <span className="font-medium">{speaker.name}</span>
                {speaker.title && (
                  <span className="text-muted-foreground">• {speaker.title}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <Button
          variant="ghost"
          onClick={onEdit}
          className="!h-8 !w-8 !min-h-0 !p-0"
        >
          <Edit2 className="h-4 w-4" />
        </Button>
        <Button
          variant="danger"
          onClick={handleDelete}
          disabled={isDeleting}
          className="!h-8 !w-8 !min-h-0 !p-0"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
