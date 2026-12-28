"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { bulkRemoveParticipantsAction } from "@/features/events/actions";

interface BulkParticipantControlsProps {
  eventId: string;
  selectedIds: string[];
  onClearSelection: () => void;
}

export function BulkParticipantControls({ eventId, selectedIds, onClearSelection }: BulkParticipantControlsProps) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  if (selectedIds.length === 0) return null;

  const handleBulkRemove = async () => {
    if (!confirm(`Remove ${selectedIds.length} registration(s)? Any selection with attendance or certificate history will be blocked. This cannot be undone.`)) {
      return;
    }

    setLoading(true);
    setMessage(null);
    try {
      const result = await bulkRemoveParticipantsAction(eventId, selectedIds);
      if (result.ok) {
        setMessage({ type: "success", text: result.message || `Removed ${selectedIds.length} participant(s)` });
        onClearSelection();
        // Clear success message after 3 seconds
        setTimeout(() => setMessage(null), 3000);
      } else {
        setMessage({ type: "error", text: result.message || "Failed to remove participants" });
      }
    } catch (error) {
      setMessage({ type: "error", text: "An error occurred while removing participants" });
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mb-4 space-y-2">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-brand bg-brand/5 p-4">
        <span className="text-sm font-medium">
          {selectedIds.length} participant{selectedIds.length !== 1 ? "s" : ""} selected
        </span>
        <div className="flex gap-2">
          <Button
            onClick={handleBulkRemove}
            disabled={loading}
            variant="danger"
            className="min-h-8 px-3 text-xs"
          >
            {loading ? "Removing..." : "Remove Selected"}
          </Button>
          <Button
            onClick={onClearSelection}
            disabled={loading}
            variant="ghost"
            className="min-h-8 px-3 text-xs"
          >
            Clear Selection
          </Button>
        </div>
      </div>
      {message && (
        <div
          role="alert"
          className={`rounded-lg px-4 py-2 text-sm ${
            message.type === "success"
              ? "bg-green-50 text-green-800 border border-green-200"
              : "bg-red-50 text-red-800 border border-red-200"
          }`}
        >
          {message.text}
        </div>
      )}
    </div>
  );
}
