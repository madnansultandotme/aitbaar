"use client";

import { useState } from "react";
import type { Event } from "@/generated/prisma/client";
import { Button, Input } from "@/components/ui";
import { X, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";

interface PublicPageSettingsProps {
  event: Event;
  onUpdate: (data: Partial<Event>) => Promise<void>;
}

async function responseError(response: Response, fallback: string): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  if (typeof body === "object" && body !== null && "error" in body && typeof body.error === "string") {
    return body.error;
  }
  return fallback;
}

export function PublicPageSettings({ event, onUpdate }: PublicPageSettingsProps) {
  const [formData, setFormData] = useState({
    introVideoUrl: event.introVideoUrl ?? "",
    publicPageEnabled: event.publicPageEnabled,
    showStats: event.showStats,
    showSpeakers: event.showSpeakers,
    showSchedule: event.showSchedule,
    showFAQ: event.showFAQ,
    expectedAttendees: event.expectedAttendees ?? "",
  });
  const [heroFile, setHeroFile] = useState<File | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [heroPreview, setHeroPreview] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleHeroChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setHeroFile(null);
      setHeroPreview(null);
      return;
    }
    setHeroFile(file);
    const reader = new FileReader();
    reader.onload = () => setHeroPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setLogoFile(null);
      setLogoPreview(null);
      return;
    }
    setLogoFile(file);
    const reader = new FileReader();
    reader.onload = () => setLogoPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleRemoveHero = async () => {
    if (!confirm("Remove hero image?")) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/events/${event.id}/hero`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error(await responseError(res, "Failed to remove hero image"));
      await onUpdate({ heroImage: null, heroImageKey: null });
      toast.success("Hero image removed");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to remove hero image");
    }
    setIsSubmitting(false);
  };

  const handleRemoveLogo = async () => {
    if (!confirm("Remove event logo?")) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/events/${event.id}/logo`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error(await responseError(res, "Failed to remove logo"));
      await onUpdate({ eventLogoUrl: null, eventLogoKey: null });
      toast.success("Logo removed");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to remove logo");
    }
    setIsSubmitting(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      // Upload hero image if selected
      if (heroFile) {
        const formData = new FormData();
        formData.append("file", heroFile);
        const res = await fetch(`/api/events/${event.id}/hero`, {
          method: "POST",
          body: formData,
        });
        if (!res.ok) throw new Error(await responseError(res, "Failed to upload hero image"));
        const { heroImage, heroImageKey } = await res.json();
        await onUpdate({ heroImage, heroImageKey });
        setHeroFile(null);
        setHeroPreview(null);
      }

      // Upload logo if selected
      if (logoFile) {
        const formData = new FormData();
        formData.append("file", logoFile);
        const res = await fetch(`/api/events/${event.id}/logo`, {
          method: "POST",
          body: formData,
        });
        if (!res.ok) throw new Error(await responseError(res, "Failed to upload logo"));
        const { eventLogoUrl, eventLogoKey } = await res.json();
        await onUpdate({ eventLogoUrl, eventLogoKey });
        setLogoFile(null);
        setLogoPreview(null);
      }

      // Update settings
      await onUpdate({
        introVideoUrl: formData.introVideoUrl || null,
        publicPageEnabled: formData.publicPageEnabled,
        showStats: formData.showStats,
        showSpeakers: formData.showSpeakers,
        showSchedule: formData.showSchedule,
        showFAQ: formData.showFAQ,
        expectedAttendees: formData.expectedAttendees === "" ? null : Number(formData.expectedAttendees),
      });

      toast.success("Public page settings saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save settings");
    }

    setIsSubmitting(false);
  };

  const currentHero = heroPreview || event.heroImage;
  const currentLogo = logoPreview || event.eventLogoUrl;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Public Page Toggle */}
      <div className="flex items-center gap-3">
        <input
          type="checkbox"
          id="publicPageEnabled"
          checked={formData.publicPageEnabled}
          onChange={(e) =>
            setFormData((prev) => ({ ...prev, publicPageEnabled: e.target.checked }))
          }
          className="h-4 w-4 rounded border-line"
        />
        <label htmlFor="publicPageEnabled" className="flex items-center gap-2 font-medium">
          {formData.publicPageEnabled ? (
            <Eye className="h-4 w-4 text-brand" />
          ) : (
            <EyeOff className="h-4 w-4 text-muted-foreground" />
          )}
          Enable Public Event Page
        </label>
      </div>

      {/* Hero Image */}
      <div>
        <label className="mb-2 block text-sm font-medium">Hero Image</label>
        {currentHero && (
          <div className="mb-3">
            <img
              src={currentHero}
              alt="Hero"
              className="h-48 w-full rounded-lg object-cover"
            />
            <div className="mt-2 flex gap-2">
              {event.heroImage && !heroFile && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleRemoveHero}
                  disabled={isSubmitting}
                  className="!text-sm"
                >
                  <X className="mr-2 h-3 w-3" />
                  Remove Hero
                </Button>
              )}
              {heroFile && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setHeroFile(null);
                    setHeroPreview(null);
                  }}
                  className="!text-sm"
                >
                  Cancel
                </Button>
              )}
            </div>
          </div>
        )}
        <label htmlFor="hero" className="cursor-pointer">
          <input
            id="hero"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleHeroChange}
          />
          <Button type="button" variant="secondary" className="pointer-events-none !text-sm">
            {heroFile
              ? "Hero selected"
              : currentHero
              ? "Change Hero Image"
              : "Upload Hero Image"}
          </Button>
        </label>
        <p className="mt-1 text-xs text-muted-foreground">
          Recommended: 1920x600px or similar wide format, max 10MB
        </p>
      </div>

      {/* Event Logo */}
      <div>
        <label className="mb-2 block text-sm font-medium">Event Logo</label>
        {currentLogo && (
          <div className="mb-3">
            <img
              src={currentLogo}
              alt="Logo"
              className="h-24 w-auto rounded-lg object-contain bg-surface/50 p-2"
            />
            <div className="mt-2 flex gap-2">
              {event.eventLogoUrl && !logoFile && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleRemoveLogo}
                  disabled={isSubmitting}
                  className="!text-sm"
                >
                  <X className="mr-2 h-3 w-3" />
                  Remove Logo
                </Button>
              )}
              {logoFile && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setLogoFile(null);
                    setLogoPreview(null);
                  }}
                  className="!text-sm"
                >
                  Cancel
                </Button>
              )}
            </div>
          </div>
        )}
        <label htmlFor="logo" className="cursor-pointer">
          <input
            id="logo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleLogoChange}
          />
          <Button type="button" variant="secondary" className="pointer-events-none !text-sm">
            {logoFile
              ? "Logo selected"
              : currentLogo
              ? "Change Logo"
              : "Upload Logo"}
          </Button>
        </label>
        <p className="mt-1 text-xs text-muted-foreground">
          Recommended: Square or horizontal format, transparent background, max 5MB
        </p>
      </div>

      {/* Intro Video URL */}
      <div>
        <label htmlFor="introVideoUrl" className="mb-2 block text-sm font-medium">
          Intro Video URL (YouTube/Vimeo)
        </label>
        <Input
          id="introVideoUrl"
          type="url"
          value={formData.introVideoUrl}
          onChange={(e) =>
            setFormData((prev) => ({ ...prev, introVideoUrl: e.target.value }))
          }
          placeholder="https://www.youtube.com/watch?v=..."
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Embed a video on your public event page
        </p>
      </div>

      {/* Expected Attendees */}
      <div>
        <label htmlFor="expectedAttendees" className="mb-2 block text-sm font-medium">
          Expected Attendees
        </label>
        <Input
          id="expectedAttendees"
          type="number"
          min="0"
          step="1"
          value={formData.expectedAttendees}
          onChange={(e) =>
            setFormData((prev) => ({ ...prev, expectedAttendees: e.target.value }))
          }
          placeholder="e.g. 500"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Displayed as a stat on the public page (if stats are enabled)
        </p>
      </div>

      {/* Visibility Toggles */}
      <div className="space-y-3 rounded-lg border bg-surface/50 p-4">
        <h3 className="text-sm font-medium">Show on Public Page</h3>

        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={formData.showStats}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, showStats: e.target.checked }))
            }
            className="h-4 w-4 rounded border-line"
          />
          <span className="text-sm">Statistics (attendees, days, speakers)</span>
        </label>

        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={formData.showSpeakers}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, showSpeakers: e.target.checked }))
            }
            className="h-4 w-4 rounded border-line"
          />
          <span className="text-sm">Speakers</span>
        </label>

        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={formData.showSchedule}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, showSchedule: e.target.checked }))
            }
            className="h-4 w-4 rounded border-line"
          />
          <span className="text-sm">Schedule</span>
        </label>

        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={formData.showFAQ}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, showFAQ: e.target.checked }))
            }
            className="h-4 w-4 rounded border-line"
          />
          <span className="text-sm">FAQ</span>
        </label>
      </div>

      {/* Submit */}
      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : "Save Public Page Settings"}
        </Button>
      </div>
    </form>
  );
}
