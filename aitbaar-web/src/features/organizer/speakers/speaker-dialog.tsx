"use client";

import { useState, useEffect } from "react";
import type { Speaker } from "@/generated/prisma/client";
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

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-white p-6 shadow-xl">
        <h2 className="mb-6 text-2xl font-bold">{speaker ? "Edit Speaker" : "Add Speaker"}</h2>

        <form onSubmit={handleSubmit} className="space-y-6">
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
              <label htmlFor="photo" className="cursor-pointer">
                <div className="flex items-center gap-2 rounded-md border border-input bg-background px-4 py-2 text-sm hover:bg-accent hover:text-accent-foreground">
                  <Upload className="h-4 w-4" />
                  {photoFile ? "Change Photo" : "Upload Photo"}
                </div>
                <input
                  id="photo"
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={handlePhotoChange}
                />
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
              value={formData.name}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, name: e.target.value }))
              }
              placeholder="John Doe"
            />
            {errors.name && (
              <p className="mt-1 text-sm text-destructive">{errors.name}</p>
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
                value={formData.linkedIn}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, linkedIn: e.target.value }))
                }
                placeholder="https://linkedin.com/in/username"
              />
              {errors.linkedIn && (
                <p className="mt-1 text-sm text-destructive">{errors.linkedIn}</p>
              )}
            </div>

            <div>
              <label htmlFor="twitter" className="mb-1 block text-sm font-medium">Twitter/X</label>
              <Input
                id="twitter"
                value={formData.twitter}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, twitter: e.target.value }))
                }
                placeholder="https://twitter.com/username"
              />
              {errors.twitter && (
                <p className="mt-1 text-sm text-destructive">{errors.twitter}</p>
              )}
            </div>

            <div>
              <label htmlFor="website" className="mb-1 block text-sm font-medium">Website</label>
              <Input
                id="website"
                value={formData.website}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, website: e.target.value }))
                }
                placeholder="https://example.com"
              />
              {errors.website && (
                <p className="mt-1 text-sm text-destructive">{errors.website}</p>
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
    </div>
  );
}
