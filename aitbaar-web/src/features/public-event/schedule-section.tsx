import type { EventDay, EventSession, Speaker } from "@/generated/prisma/client";
import { Clock, MapPin } from "lucide-react";

type PublicSession = Pick<EventSession, "id" | "type" | "title" | "description" | "startTime" | "endTime" | "location"> & {
  speakers: Array<{ speaker: Pick<Speaker, "id" | "name" | "title" | "photoUrl"> }>;
};

type PublicDay = Pick<EventDay, "id" | "dayNumber" | "label" | "date" | "startTime" | "endTime"> & {
  sessions: PublicSession[];
};

interface ScheduleSectionProps {
  days: PublicDay[];
}

const SESSION_TYPE_LABELS: Record<string, string> = {
  KEYNOTE: "Keynote",
  PANEL: "Panel",
  WORKSHOP: "Workshop",
  TALK: "Talk",
  NETWORKING: "Networking",
  BREAK: "Break",
  OPENING: "Opening",
  CLOSING: "Closing",
};

const SESSION_TYPE_COLORS: Record<string, string> = {
  KEYNOTE: "bg-purple-100 text-purple-800 border-purple-200",
  PANEL: "bg-blue-100 text-blue-800 border-blue-200",
  WORKSHOP: "bg-green-100 text-green-800 border-green-200",
  TALK: "bg-orange-100 text-orange-800 border-orange-200",
  NETWORKING: "bg-pink-100 text-pink-800 border-pink-200",
  BREAK: "bg-gray-100 text-gray-800 border-gray-200",
  OPENING: "bg-yellow-100 text-yellow-800 border-yellow-200",
  CLOSING: "bg-red-100 text-red-800 border-red-200",
};

export function ScheduleSection({ days }: ScheduleSectionProps) {
  return (
    <section id="schedule" aria-labelledby="public-schedule-heading">
      <h2 id="public-schedule-heading" className="mb-6 text-2xl font-semibold tracking-tight">Schedule</h2>

      <div className="space-y-8">
        {days.map((day) => (
          <div key={day.id}>
            <div className="mb-6">
              <h3 className="text-2xl font-semibold">
                {day.label || `Day ${day.dayNumber}`}
              </h3>
              <p className="text-muted-foreground">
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

            <div className="space-y-4">
              {day.sessions.length === 0 ? (
                <p className="text-sm text-muted-foreground">No sessions have been announced for this day yet.</p>
              ) : day.sessions.map((session) => (
                <div
                  key={session.id}
                  className="relative overflow-hidden rounded-lg border bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
                >
                  {/* Timeline indicator */}
                  <div className="absolute left-0 top-0 h-full w-1 bg-brand" />

                  <div className="ml-4">
                    <div className="mb-3 flex flex-wrap items-start gap-3">
                      <span
                        className={`inline-block rounded-full border px-3 py-1 text-xs font-medium ${
                          SESSION_TYPE_COLORS[session.type] ||
                          "bg-gray-100 text-gray-800 border-gray-200"
                        }`}
                      >
                        {SESSION_TYPE_LABELS[session.type] || session.type}
                      </span>

                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Clock className="h-4 w-4" />
                          <span>
                            {session.startTime} - {session.endTime}
                          </span>
                        </div>

                        {session.location && (
                          <div className="flex items-center gap-1">
                            <MapPin className="h-4 w-4" />
                            <span>{session.location}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <h4 className="mb-2 text-xl font-semibold">{session.title}</h4>

                    {session.description && (
                      <p className="mb-4 text-muted-foreground">
                        {session.description}
                      </p>
                    )}

                    {session.speakers.length > 0 && (
                      <div className="flex flex-wrap gap-3">
                        {session.speakers.map(({ speaker }) => (
                          <div
                            key={speaker.id}
                            className="flex items-center gap-2 rounded-full bg-surface px-3 py-1"
                          >
                            {speaker.photoUrl && (
                              <img
                                src={speaker.photoUrl}
                                alt={speaker.name}
                                className="h-6 w-6 rounded-full object-cover"
                              />
                            )}
                            <span className="text-sm font-medium">
                              {speaker.name}
                            </span>
                            {speaker.title && (
                              <span className="text-xs text-muted-foreground">
                                • {speaker.title}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
