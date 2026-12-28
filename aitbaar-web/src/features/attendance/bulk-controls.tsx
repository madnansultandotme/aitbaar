"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { bulkAttendanceAction } from "@/features/events/actions";

interface BulkControlsProps {
  eventId: string;
  selectedIds: string[];
  dayId?: string;
  onClearSelection: () => void;
}

export function BulkControls({ eventId, selectedIds, dayId, onClearSelection }: BulkControlsProps) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  if (selectedIds.length === 0) return null;

  const handleBulkMark = async (present: boolean) => {
    setLoading(true);
    setMessage(null);
    try {
      const result = await bulkAttendanceAction(eventId, selectedIds, present, dayId);
      if (result.ok) {
        setMessage({ type: "success", text: result.message || `Marked ${selectedIds.length} participant(s) as ${present ? "present" : "absent"}` });
        onClearSelection();
        // Clear success message after 3 seconds
        setTimeout(() => setMessage(null), 3000);
      } else {
        setMessage({ type: "error", text: result.message || "Failed to update attendance" });
      }
    } catch (error) {
      setMessage({ type: "error", text: "An error occurred while updating attendance" });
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
            onClick={() => handleBulkMark(true)}
            disabled={loading}
            variant="primary"
            className="min-h-8 px-3 text-xs"
          >
            {loading ? "Marking..." : "Mark Present"}
          </Button>
          <Button
            onClick={() => handleBulkMark(false)}
            disabled={loading}
            variant="secondary"
            className="min-h-8 px-3 text-xs"
          >
            {loading ? "Marking..." : "Mark Absent"}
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
