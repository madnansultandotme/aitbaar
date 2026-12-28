"use client";

import { useState } from "react";
import type { Speaker } from "@/generated/prisma/client";
import { Button } from "@/components/ui";
import { Edit2, Trash2, Link as LinkIcon, Globe } from "lucide-react";
import { toast } from "sonner";

interface SpeakerCardProps {
  speaker: Speaker;
  onEdit: () => void;
  onDelete: (id: string) => void;
}

export function SpeakerCard({ speaker, onEdit, onDelete }: SpeakerCardProps) {
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (!confirm(`Delete ${speaker.name}? This will also remove them from all sessions.`)) {
      return;
    }

    setIsDeleting(true);
    try {
      const res = await fetch(`/api/speakers/${speaker.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to delete speaker");
      }

      onDelete(speaker.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete speaker");
      setIsDeleting(false);
    }
  };

  const initials = speaker.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="group relative overflow-hidden rounded-lg border bg-card p-6 transition-shadow hover:shadow-lg">
      <div className="mb-4 flex items-start gap-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface text-lg font-semibold">
          {speaker.photoUrl ? (
            <img src={speaker.photoUrl} alt={speaker.name} className="h-full w-full object-cover" />
          ) : (
            <span>{initials}</span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="font-semibold truncate">{speaker.name}</h3>
          {speaker.title && (
            <p className="text-sm text-muted-foreground truncate">{speaker.title}</p>
          )}
          {speaker.organization && (
            <p className="text-sm text-muted-foreground truncate">{speaker.organization}</p>
          )}
        </div>
      </div>

      {speaker.bio && (
        <p className="mb-4 line-clamp-3 text-sm text-muted-foreground">
          {speaker.bio}
        </p>
      )}

      {(speaker.linkedIn || speaker.twitter || speaker.website) && (
        <div className="mb-4 flex gap-2">
          {speaker.linkedIn && (
            <a
              href={speaker.linkedIn}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-foreground"
              title="LinkedIn"
            >
              <LinkIcon className="h-4 w-4" />
            </a>
          )}
          {speaker.twitter && (
            <a
              href={speaker.twitter}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-foreground"
              title="Twitter/X"
            >
              <LinkIcon className="h-4 w-4" />
            </a>
          )}
          {speaker.website && (
            <a
              href={speaker.website}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-foreground"
              title="Website"
            >
              <Globe className="h-4 w-4" />
            </a>
          )}
        </div>
      )}

      <div className="flex gap-2">
        <Button
          variant="secondary"
          onClick={onEdit}
          className="flex-1 !text-sm !px-3 !py-2 !min-h-0"
        >
          <Edit2 className="mr-2 h-3 w-3" />
          Edit
        </Button>
        <Button
          variant="danger"
          onClick={handleDelete}
          disabled={isDeleting}
          className="!text-sm !px-3 !py-2 !min-h-0"
        >
          <Trash2 className="h-3 w-3" />
        </Button>
      </div>
    </div>
  );
}
