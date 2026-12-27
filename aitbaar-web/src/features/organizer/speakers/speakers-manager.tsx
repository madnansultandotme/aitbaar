"use client";

import { useState } from "react";
import type { Event, Speaker } from "@/generated/prisma/client";
import { Button } from "@/components/ui";
import { SpeakerCard } from "./speaker-card";
import { SpeakerDialog } from "./speaker-dialog";
import { Plus } from "lucide-react";

interface SpeakersManagerProps {
  event: Event;
  speakers: Speaker[];
}

export function SpeakersManager({ event, speakers: initialSpeakers }: SpeakersManagerProps) {
  const [speakers, setSpeakers] = useState<Speaker[]>(initialSpeakers);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSpeaker, setEditingSpeaker] = useState<Speaker | null>(null);

  const handleAddClick = () => {
    setEditingSpeaker(null);
    setDialogOpen(true);
  };

  const handleEditClick = (speaker: Speaker) => {
    setEditingSpeaker(speaker);
    setDialogOpen(true);
  };

  const handleSpeakerSaved = (speaker: Speaker) => {
    if (editingSpeaker) {
      // Update existing
      setSpeakers((prev) =>
        prev.map((s) => (s.id === speaker.id ? speaker : s))
      );
    } else {
      // Add new
      setSpeakers((prev) => [...prev, speaker]);
    }
    setDialogOpen(false);
    setEditingSpeaker(null);
  };

  const handleSpeakerDeleted = (speakerId: string) => {
    setSpeakers((prev) => prev.filter((s) => s.id !== speakerId));
  };

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{event.name}</h1>
          <p className="mt-2 text-muted-foreground">
            Manage speakers for your event
          </p>
        </div>
        <Button onClick={handleAddClick}>
          <Plus className="mr-2 h-4 w-4" />
          Add Speaker
        </Button>
      </div>

      {speakers.length === 0 ? (
        <div className="rounded-lg border border-dashed p-12 text-center">
          <p className="mb-4 text-lg text-muted-foreground">
            No speakers added yet
          </p>
          <Button onClick={handleAddClick} variant="secondary">
            <Plus className="mr-2 h-4 w-4" />
            Add Your First Speaker
          </Button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {speakers.map((speaker) => (
            <SpeakerCard
              key={speaker.id}
              speaker={speaker}
              onEdit={() => handleEditClick(speaker)}
              onDelete={handleSpeakerDeleted}
            />
          ))}
        </div>
      )}

      <SpeakerDialog
        eventId={event.id}
        speaker={editingSpeaker}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSaved={handleSpeakerSaved}
      />
    </div>
  );
}
