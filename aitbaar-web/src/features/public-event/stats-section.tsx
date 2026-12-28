import { Users, Calendar, User } from "lucide-react";

interface StatsSectionProps {
  expectedAttendees: number | null;
  registeredCount: number;
  daysCount: number;
  speakersCount: number;
}

export function StatsSection({
  expectedAttendees,
  registeredCount,
  daysCount,
  speakersCount,
}: StatsSectionProps) {
  const stats = [
    {
      icon: Users,
      label: "Expected Attendees",
      value: expectedAttendees !== null ? expectedAttendees.toLocaleString() : registeredCount > 0 ? `${registeredCount}+` : "TBA",
      show: true,
    },
    {
      icon: Calendar,
      label: daysCount === 1 ? "Day" : "Days",
      value: daysCount,
      show: daysCount > 0,
    },
    {
      icon: User,
      label: speakersCount === 1 ? "Speaker" : "Speakers",
      value: speakersCount,
      show: speakersCount > 0,
    },
  ].filter((stat) => stat.show);

  if (stats.length === 0) return null;

  return (
    <section className="border-y bg-surface/30 py-8">
      <div className="container mx-auto max-w-6xl px-4">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          {stats.map((stat, index) => (
            <div key={index} className="text-center">
              <div className="mb-2 flex justify-center">
                <stat.icon className="h-8 w-8 text-brand" />
              </div>
              <div className="text-3xl font-bold">{stat.value}</div>
              <div className="text-sm text-muted-foreground">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
