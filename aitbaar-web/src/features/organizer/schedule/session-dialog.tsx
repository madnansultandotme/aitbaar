"use client";

import { useState, useEffect } from "react";
import type { SessionType, Speaker } from "@/generated/prisma/client";
import type { SessionWithSpeakers } from "@/lib/services/session.service";
import { ModalDialog } from "@/components/modal-dialog";
import { Button, Input, Textarea } from "@/components/ui";
import { X } from "lucide-react";
import { toast } from "sonner";

interface SessionDialogProps {
  eventId: string;
  dayId: string;
  speakers: Speaker[];
  session: SessionWithSpeakers | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (session: SessionWithSpeakers) => void;
}

const SESSION_TYPES = [
  { value: "KEYNOTE", label: "Keynote" },
  { value: "PANEL", label: "Panel" },
  { value: "WORKSHOP", label: "Workshop" },
  { value: "TALK", label: "Talk" },
  { value: "NETWORKING", label: "Networking" },
  { value: "BREAK", label: "Break" },
  { value: "OPENING", label: "Opening" },
  { value: "CLOSING", label: "Closing" },
];

export function SessionDialog({
  eventId,
  dayId,
  speakers,
  session,
  open,
  onOpenChange,
  onSaved,
}: SessionDialogProps) {
  const [formData, setFormData] = useState<{
    type: SessionType;
    title: string;
    description: string;
    startTime: string;
    endTime: string;
    location: string;
  }>({
    type: "TALK",
    title: "",
    description: "",
    startTime: "",
    endTime: "",
    location: "",
  });
  const [selectedSpeakerIds, setSelectedSpeakerIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (session) {
      setFormData({
        type: session.type,
        title: session.title,
        description: session.description ?? "",
        startTime: session.startTime,
        endTime: session.endTime,
        location: session.location ?? "",
      });
      setSelectedSpeakerIds(session.speakers.map((s) => s.speakerId));
    } else {
      setFormData({
        type: "TALK",
        title: "",
        description: "",
        startTime: "",
        endTime: "",
        location: "",
      });
      setSelectedSpeakerIds([]);
    }
    setErrors({});
  }, [session, open]);

  const toggleSpeaker = (speakerId: string) => {
    setSelectedSpeakerIds((prev) =>
      prev.includes(speakerId)
        ? prev.filter((id) => id !== speakerId)
        : [...prev, speakerId]
    );
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.title.trim()) {
      newErrors.title = "Title is required";
    }

    if (!formData.startTime) {
      newErrors.startTime = "Start time is required";
    }

    if (!formData.endTime) {
      newErrors.endTime = "End time is required";
    }

    if (formData.startTime && formData.endTime && formData.startTime >= formData.endTime) {
      newErrors.endTime = "End time must be after start time";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) return;

    setIsSubmitting(true);

    try {
      let savedSession: SessionWithSpeakers;

      if (session) {
        // Update existing session
        const res = await fetch(`/api/sessions/${session.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...formData,
            speakerIds: selectedSpeakerIds,
          }),
        });

        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.error || "Failed to update session");
        }

        savedSession = await res.json();
      } else {
        // Create new session
        const res = await fetch("/api/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            eventId,
            dayId,
            ...formData,
            speakerIds: selectedSpeakerIds,
          }),
        });

        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.error || "Failed to create session");
        }

        savedSession = await res.json();
      }

      onSaved(savedSession);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "An error occurred");
      setIsSubmitting(false);
    }
  };

  return (
    <ModalDialog open={open} onClose={() => onOpenChange(false)} label={session ? "Edit session" : "Add session"}>
      <div className="p-5 sm:p-6">
        <div className="mb-6 flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold text-ink">
            {session ? "Edit Session" : "Add Session"}
          </h2>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close dialog"
            className="grid size-11 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-ink"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {/* Type */}
          <div>
            <label htmlFor="type" className="mb-1 block text-sm font-medium">
              Session Type <span className="text-destructive">*</span>
            </label>
            <select
              id="type"
              value={formData.type}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, type: e.target.value as SessionType }))
              }
              required
              className="block w-full min-h-11 rounded-lg border border-line bg-white px-3.5 text-base text-ink shadow-xs transition-colors hover:border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15 sm:text-sm"
            >
              {SESSION_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          {/* Title */}
          <div>
            <label htmlFor="title" className="mb-1 block text-sm font-medium">
              Title <span className="text-destructive">*</span>
            </label>
            <Input
              id="title"
              required
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? "title-error" : undefined}
              value={formData.title}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="Session title"
            />
            {errors.title && (
              <p id="title-error" role="alert" className="mt-1 text-sm text-destructive">{errors.title}</p>
            )}
          </div>

          {/* Description */}
          <div>
            <label htmlFor="description" className="mb-1 block text-sm font-medium">
              Description
            </label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder="Brief description of the session..."
              rows={3}
            />
          </div>

          {/* Time */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="startTime" className="mb-1 block text-sm font-medium">
                Start Time <span className="text-destructive">*</span>
              </label>
              <Input
                id="startTime"
                type="time"
                required
                aria-invalid={Boolean(errors.startTime)}
                aria-describedby={errors.startTime ? "start-time-error" : undefined}
                value={formData.startTime}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, startTime: e.target.value }))
                }
              />
              {errors.startTime && (
                <p id="start-time-error" role="alert" className="mt-1 text-sm text-destructive">{errors.startTime}</p>
              )}
            </div>

            <div>
              <label htmlFor="endTime" className="mb-1 block text-sm font-medium">
                End Time <span className="text-destructive">*</span>
              </label>
              <Input
                id="endTime"
                type="time"
                required
                aria-invalid={Boolean(errors.endTime)}
                aria-describedby={errors.endTime ? "end-time-error" : undefined}
                value={formData.endTime}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, endTime: e.target.value }))
                }
              />
              {errors.endTime && (
                <p id="end-time-error" role="alert" className="mt-1 text-sm text-destructive">{errors.endTime}</p>
              )}
            </div>
          </div>

          {/* Location */}
          <div>
            <label htmlFor="location" className="mb-1 block text-sm font-medium">
              Location
            </label>
            <Input
              id="location"
              value={formData.location}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, location: e.target.value }))
              }
              placeholder="Room, hall, or online link"
            />
          </div>

          {/* Speakers */}
          <div>
            <label className="mb-2 block text-sm font-medium">Speakers</label>
            {speakers.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No speakers added yet. Add speakers first to assign them to sessions.
              </p>
            ) : (
              <div className="max-h-48 space-y-2 overflow-y-auto rounded-lg border p-3">
                {speakers.map((speaker) => (
                  <label
                    key={speaker.id}
                    className="flex cursor-pointer items-center gap-3 rounded p-2 hover:bg-surface"
                  >
                    <input
                      type="checkbox"
                      checked={selectedSpeakerIds.includes(speaker.id)}
                      onChange={() => toggleSpeaker(speaker.id)}
                      className="h-4 w-4 rounded border-line"
                    />
                    <div className="flex flex-1 items-center gap-2">
                      {speaker.photoUrl && (
                        <img
                          src={speaker.photoUrl}
                          alt={speaker.name}
                          className="h-8 w-8 rounded-full object-cover"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="font-medium">{speaker.name}</div>
                        {speaker.title && (
                          <div className="text-xs text-muted-foreground truncate">
                            {speaker.title}
                          </div>
                        )}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : session ? "Save Changes" : "Add Session"}
            </Button>
          </div>
        </form>
      </div>
    </ModalDialog>
  );
}
