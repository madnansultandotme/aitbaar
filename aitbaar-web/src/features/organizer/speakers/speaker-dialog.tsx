"use client";

import { useState, useEffect } from "react";
import type { Speaker } from "@/generated/prisma/client";
import { ModalDialog } from "@/components/modal-dialog";
import { Button, Input, Textarea } from "@/components/ui";
import { Upload, X } from "lucide-react";
import { toast } from "sonner";

interface SpeakerDialogProps {
  eventId: string;
  speaker: Speaker | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (speaker: Speaker) => void;
}

export function SpeakerDialog({
  eventId,
  speaker,
  open,
  onOpenChange,
  onSaved,
}: SpeakerDialogProps) {
  const [formData, setFormData] = useState({
    name: "",
    title: "",
    organization: "",
    bio: "",
    linkedIn: "",
    twitter: "",
    website: "",
  });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (speaker) {
      setFormData({
        name: speaker.name,
        title: speaker.title ?? "",
        organization: speaker.organization ?? "",
        bio: speaker.bio ?? "",
        linkedIn: speaker.linkedIn ?? "",
        twitter: speaker.twitter ?? "",
        website: speaker.website ?? "",
      });
      setPhotoPreview(speaker.photoUrl);
      setPhotoFile(null);
      setRemovePhoto(false);
    } else {
      setFormData({
        name: "",
        title: "",
        organization: "",
        bio: "",
        linkedIn: "",
        twitter: "",
        website: "",
      });
      setPhotoPreview(null);
      setPhotoFile(null);
      setRemovePhoto(false);
    }
    setErrors({});
  }, [speaker, open]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
      setPhotoPreview(URL.createObjectURL(file));
      setRemovePhoto(false);
    }
  };

  const handleRemovePhoto = () => {
    setPhotoFile(null);
    setPhotoPreview(null);
    setRemovePhoto(true);
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      newErrors.name = "Name is required";
    }

    if (formData.linkedIn && !formData.linkedIn.startsWith("http")) {
      newErrors.linkedIn = "Must be a full URL (https://...)";
    }

    if (formData.twitter && !formData.twitter.startsWith("http")) {
      newErrors.twitter = "Must be a full URL (https://...)";
    }

    if (formData.website && !formData.website.startsWith("http")) {
      newErrors.website = "Must be a full URL (https://...)";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) return;

    setIsSubmitting(true);

    try {
      let savedSpeaker: Speaker;

      if (speaker) {
        // Update existing speaker
        const res = await fetch(`/api/speakers/${speaker.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...formData,
            removePhoto,
          }),
        });

        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.error || "Failed to update speaker");
        }

        savedSpeaker = await res.json();
      } else {
        // Create new speaker
        const res = await fetch("/api/speakers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            eventId,
            ...formData,
          }),
        });

        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.error || "Failed to create speaker");
        }

        savedSpeaker = await res.json();
      }

      // Upload photo if selected
      if (photoFile) {
        const formData = new FormData();
        formData.append("file", photoFile);

        const uploadRes = await fetch(`/api/speakers/${savedSpeaker.id}/photo`, {
          method: "POST",
          body: formData,
        });

        if (!uploadRes.ok) {
          throw new Error("Failed to upload photo");
        }

        savedSpeaker = await uploadRes.json();
      }

      onSaved(savedSpeaker);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "An error occurred");
      setIsSubmitting(false);
    }
  };

  const initials = formData.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <ModalDialog open={open} onClose={() => onOpenChange(false)} label={speaker ? "Edit speaker" : "Add speaker"}>
      <div className="p-5 sm:p-6">
        <div className="mb-6 flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold text-ink">{speaker ? "Edit Speaker" : "Add Speaker"}</h2>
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
          {/* Photo Upload */}
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface text-lg font-semibold">
              {photoPreview ? (
                <img src={photoPreview} alt={formData.name} className="h-full w-full object-cover" />
              ) : (
                <span>{initials || "?"}</span>
              )}
            </div>

            <div className="flex-1">
              <label htmlFor="photo" className="inline-block cursor-pointer">
                <input
                  id="photo"
                  type="file"
                  accept="image/*"
                  className="peer sr-only"
                  onChange={handlePhotoChange}
                />
                <span className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-medium text-ink transition-colors hover:bg-surface peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand">
                  <Upload className="size-4" aria-hidden />
                  {photoFile ? "Change Photo" : "Upload Photo"}
                </span>
              </label>
              {photoPreview && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="mt-2 text-sm text-muted-foreground hover:text-foreground"
                >
                  <X className="mr-1 inline h-3 w-3" />
                  Remove Photo
                </button>
              )}
            </div>
          </div>

          {/* Name */}
          <div>
            <label htmlFor="name" className="mb-1 block text-sm font-medium">
              Name <span className="text-destructive">*</span>
            </label>
            <Input
              id="name"
              required
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "name-error" : undefined}
              value={formData.name}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, name: e.target.value }))
              }
              placeholder="John Doe"
            />
            {errors.name && (
              <p id="name-error" role="alert" className="mt-1 text-sm text-destructive">{errors.name}</p>
            )}
          </div>

          {/* Title */}
          <div>
            <label htmlFor="title" className="mb-1 block text-sm font-medium">Title</label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="CEO, Senior Engineer, etc."
            />
          </div>

          {/* Organization */}
          <div>
            <label htmlFor="organization" className="mb-1 block text-sm font-medium">Organization</label>
            <Input
              id="organization"
              value={formData.organization}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, organization: e.target.value }))
              }
              placeholder="Company or institution"
            />
          </div>

          {/* Bio */}
          <div>
            <label htmlFor="bio" className="mb-1 block text-sm font-medium">Bio</label>
            <Textarea
              id="bio"
              value={formData.bio}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, bio: e.target.value }))
              }
              placeholder="Brief biography..."
              rows={4}
            />
          </div>

          {/* Social Links */}
          <div className="space-y-4">
            <h3 className="text-sm font-medium">Social Links</h3>

            <div>
              <label htmlFor="linkedIn" className="mb-1 block text-sm font-medium">LinkedIn</label>
              <Input
                id="linkedIn"
                aria-invalid={Boolean(errors.linkedIn)}
                aria-describedby={errors.linkedIn ? "linkedin-error" : undefined}
                value={formData.linkedIn}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, linkedIn: e.target.value }))
                }
                placeholder="https://linkedin.com/in/username"
              />
              {errors.linkedIn && (
                <p id="linkedin-error" role="alert" className="mt-1 text-sm text-destructive">{errors.linkedIn}</p>
              )}
            </div>

            <div>
              <label htmlFor="twitter" className="mb-1 block text-sm font-medium">Twitter/X</label>
              <Input
                id="twitter"
                aria-invalid={Boolean(errors.twitter)}
                aria-describedby={errors.twitter ? "twitter-error" : undefined}
                value={formData.twitter}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, twitter: e.target.value }))
                }
                placeholder="https://twitter.com/username"
              />
              {errors.twitter && (
                <p id="twitter-error" role="alert" className="mt-1 text-sm text-destructive">{errors.twitter}</p>
              )}
            </div>

            <div>
              <label htmlFor="website" className="mb-1 block text-sm font-medium">Website</label>
              <Input
                id="website"
                aria-invalid={Boolean(errors.website)}
                aria-describedby={errors.website ? "website-error" : undefined}
                value={formData.website}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, website: e.target.value }))
                }
                placeholder="https://example.com"
              />
              {errors.website && (
                <p id="website-error" role="alert" className="mt-1 text-sm text-destructive">{errors.website}</p>
              )}
            </div>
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
              {isSubmitting ? "Saving..." : speaker ? "Save Changes" : "Add Speaker"}
            </Button>
          </div>
        </form>
      </div>
    </ModalDialog>
  );
}
