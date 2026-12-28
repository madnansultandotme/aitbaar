"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ChangeEvent } from "react";
import { Camera } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Button, Card, Notice } from "@/components/ui";

export function PhotoCard({ name, image }: { name: string; image: string | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setError(null);
    setMessage(null);
    const selected = e.target.files?.[0];
    if (!selected) {
      setFile(null);
      setPreview(null);
      return;
    }
    // Validate file type and size
    if (!["image/png", "image/jpeg", "image/jpg"].includes(selected.type)) {
      setError("Only PNG and JPEG images are supported.");
      setFile(null);
      setPreview(null);
      return;
    }
    if (selected.size > 5 * 1024 * 1024) {
      setError("Image must be smaller than 5MB.");
      setFile(null);
      setPreview(null);
      return;
    }
    setFile(selected);
    const reader = new FileReader();
    reader.onload = () => setPreview(reader.result as string);
    reader.readAsDataURL(selected);
  }

  async function uploadPhoto(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) return setError("Choose an image first.");
    setError(null);
    setMessage(null);
    setPending(true);

    const formData = new FormData();
    formData.append("photo", file);

    try {
      const res = await fetch("/api/account/upload-photo", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setPending(false);
        return setError(data?.error || "Could not upload photo. Try again.");
      }
      setMessage("Your photo has been updated.");
      setFile(null);
      setPreview(null);
      router.refresh();
    } catch {
      setError("Could not upload photo. Try again.");
    } finally {
      setPending(false);
    }
  }

  async function removePhoto() {
    setError(null);
    setMessage(null);
    setPending(true);
    try {
      const res = await fetch("/api/account/remove-photo", { method: "POST" });
      if (!res.ok) {
        setPending(false);
        return setError("Could not remove photo. Try again.");
      }
      setMessage("Your photo has been removed.");
      router.refresh();
    } catch {
      setError("Could not remove photo. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center gap-2">
        <Camera className="size-5 text-brand" aria-hidden />
        <h2 className="text-base font-semibold">Profile photo</h2>
      </div>
      {error && <Notice tone="bad">{error}</Notice>}
      {message && <Notice tone="ok">{message}</Notice>}
      <div className="mt-4 space-y-4">
        <div className="flex items-center gap-4">
          <Avatar name={name} image={preview || image} size="lg" />
          <div className="text-sm text-muted">
            <p>PNG or JPEG, max 5MB.</p>
            <p>Shown on your public organizer page and event guest lists.</p>
          </div>
        </div>
        {file ? (
          <form onSubmit={uploadPhoto} className="flex gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Uploading…" : "Upload photo"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setFile(null);
                setPreview(null);
                setError(null);
              }}
            >
              Cancel
            </Button>
          </form>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-block cursor-pointer">
              <input
                type="file"
                accept="image/png,image/jpeg,image/jpg"
                onChange={handleFileChange}
                className="peer sr-only"
              />
              <span className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line bg-white px-4 text-sm font-semibold text-ink transition-colors hover:border-brand/35 hover:bg-surface peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand">
                Choose photo
              </span>
            </label>
            {image && (
              <Button variant="ghost" onClick={removePhoto} disabled={pending}>
                {pending ? "Removing…" : "Remove"}
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
