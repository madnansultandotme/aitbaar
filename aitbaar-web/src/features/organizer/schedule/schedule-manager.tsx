"use client";

import { useState } from "react";
import type { Event, EventDay, Speaker } from "@/generated/prisma/client";
import type { SessionWithSpeakers } from "@/lib/services/session.service";
import { Button } from "@/components/ui";
import { SessionCard } from "./session-card";
import { SessionDialog } from "./session-dialog";
import { Plus } from "lucide-react";

interface DayWithSessions extends EventDay {
  sessions: SessionWithSpeakers[];
}

interface ScheduleManagerProps {
  event: Event;
  days: DayWithSessions[];
  speakers: Speaker[];
}

export function ScheduleManager({ event, days: initialDays, speakers }: ScheduleManagerProps) {
  const [days, setDays] = useState<DayWithSessions[]>(initialDays);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<SessionWithSpeakers | null>(null);
  const [selectedDayId, setSelectedDayId] = useState<string | null>(null);

  const handleAddClick = (dayId: string) => {
    setSelectedDayId(dayId);
    setEditingSession(null);
    setDialogOpen(true);
  };

  const handleEditClick = (session: SessionWithSpeakers) => {
    setEditingSession(session);
    setSelectedDayId(session.dayId);
    setDialogOpen(true);
  };

  const handleSessionSaved = (session: SessionWithSpeakers) => {
    setDays((prevDays) =>
      prevDays.map((day) => {
        if (day.id !== session.dayId) return day;

        const existingIndex = day.sessions.findIndex((s) => s.id === session.id);
        if (existingIndex >= 0) {
          // Update existing
          return {
            ...day,
            sessions: day.sessions.map((s) => (s.id === session.id ? session : s)),
          };
        } else {
          // Add new
          return {
            ...day,
            sessions: [...day.sessions, session],
          };
        }
      })
    );
    setDialogOpen(false);
    setEditingSession(null);
    setSelectedDayId(null);
  };

  const handleSessionDeleted = (sessionId: string, dayId: string) => {
    setDays((prevDays) =>
      prevDays.map((day) => {
        if (day.id !== dayId) return day;
        return {
          ...day,
          sessions: day.sessions.filter((s) => s.id !== sessionId),
        };
      })
    );
  };

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">{event.name}</h1>
        <p className="mt-2 text-muted-foreground">
          Manage your event schedule and sessions
        </p>
      </div>

      {days.length === 0 ? (
        <div className="rounded-lg border border-dashed p-12 text-center">
          <p className="mb-4 text-lg text-muted-foreground">
            No days configured for this event
          </p>
          <p className="text-sm text-muted-foreground">
            Days are created automatically based on your event date and configuration.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {days.map((day) => (
            <div key={day.id} className="rounded-lg border bg-card p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-semibold">
                    {day.label || `Day ${day.dayNumber}`}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {new Date(day.date).toLocaleDateString("en-US", {
                      weekday: "long",
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                    {day.startTime && day.endTime && (
                      <span className="ml-2">
                        • {day.startTime} - {day.endTime}
                      </span>
                    )}
                  </p>
                </div>
                <Button onClick={() => handleAddClick(day.id)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Session
                </Button>
              </div>

              {day.sessions.length === 0 ? (
                <div className="rounded-lg border border-dashed p-8 text-center">
                  <p className="mb-4 text-sm text-muted-foreground">
                    No sessions scheduled for this day
                  </p>
                  <Button
                    variant="secondary"
                    onClick={() => handleAddClick(day.id)}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add First Session
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {day.sessions.map((session) => (
                    <SessionCard
                      key={session.id}
                      session={session}
                      onEdit={() => handleEditClick(session)}
                      onDelete={handleSessionDeleted}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {selectedDayId && (
        <SessionDialog
          eventId={event.id}
          dayId={selectedDayId}
          speakers={speakers}
          session={editingSession}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          onSaved={handleSessionSaved}
        />
      )}
    </div>
  );
}
