"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";

interface Props {
  onComplete: (prefs: {
    interests: string[];
    preferredDays: string[];
    radiusKm: number;
    intent: "ATTEND_EVENTS" | "HOST_EVENTS" | "BOTH";
  }) => void;
  loading: boolean;
}

const INTEREST_OPTIONS = [
  "Technology",
  "Business",
  "Arts & Culture",
  "Sports & Fitness",
  "Education",
  "Food & Dining",
  "Music",
  "Community",
  "Health & Wellness",
  "Gaming",
  "Networking",
  "Social Impact",
];

const DAY_OPTIONS = [
  { value: "tonight", label: "Tonight" },
  { value: "this_weekend", label: "This Weekend" },
  { value: "next_week", label: "Next Week" },
  { value: "flexible", label: "I'm Flexible" },
];

const RADIUS_OPTIONS = [
  { value: 5, label: "5 km - Very close" },
  { value: 15, label: "15 km - Nearby" },
  { value: 30, label: "30 km - Within city" },
  { value: 50, label: "50 km - Wider area" },
];

const INTENT_OPTIONS = [
  { value: "ATTEND_EVENTS" as const, label: "Attend events", description: "Discover and join events near me" },
  { value: "HOST_EVENTS" as const, label: "Host events", description: "Organize and manage my own events" },
  { value: "BOTH" as const, label: "Both", description: "Attend and host events" },
];

export function PreferencesStep({ onComplete, loading }: Props) {
  const [interests, setInterests] = useState<string[]>([]);
  const [preferredDays, setPreferredDays] = useState<string[]>([]);
  const [radiusKm, setRadiusKm] = useState(15);
  const [intent, setIntent] = useState<"ATTEND_EVENTS" | "HOST_EVENTS" | "BOTH">("ATTEND_EVENTS");

  const toggleInterest = (interest: string) => {
    setInterests((prev) => (prev.includes(interest) ? prev.filter((i) => i !== interest) : [...prev, interest]));
  };

  const toggleDay = (day: string) => {
    setPreferredDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  };

  const handleSubmit = () => {
    onComplete({ interests, preferredDays, radiusKm, intent });
  };

  const canSubmit = interests.length > 0 && preferredDays.length > 0;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="rounded-2xl border border-line bg-white p-8 shadow-sm">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-ink">Tell us what you're looking for</h2>
          <p className="mt-2 text-muted">We'll use this to show you the most relevant events first.</p>
        </div>

        <div className="space-y-8">
          {/* Intent */}
          <div>
            <label className="mb-3 block text-sm font-semibold text-ink">I want to:</label>
            <div className="grid gap-3 sm:grid-cols-3">
              {INTENT_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  onClick={() => setIntent(option.value)}
                  className={`rounded-lg border p-4 text-left transition-all ${
                    intent === option.value
                      ? "border-brand bg-brand/5 ring-2 ring-brand/20"
                      : "border-line bg-white hover:border-brand/30"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div
                      className={`flex size-5 shrink-0 items-center justify-center rounded-full border ${
                        intent === option.value ? "border-brand bg-brand" : "border-line"
                      }`}
                    >
                      {intent === option.value && <Check className="size-3 text-white" />}
                    </div>
                    <span className="font-semibold text-ink">{option.label}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted">{option.description}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Interests */}
          <div>
            <label className="mb-3 block text-sm font-semibold text-ink">
              What are you interested in? <span className="font-normal text-muted">(Pick at least one)</span>
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
              {INTEREST_OPTIONS.map((interest) => (
                <button
                  key={interest}
                  onClick={() => toggleInterest(interest)}
                  className={`rounded-lg border px-4 py-2.5 text-sm font-medium transition-all ${
                    interests.includes(interest)
                      ? "border-brand bg-brand text-white"
                      : "border-line bg-white text-ink hover:border-brand/30 hover:bg-brand/5"
                  }`}
                >
                  {interest}
                </button>
              ))}
            </div>
          </div>

          {/* Availability */}
          <div>
            <label className="mb-3 block text-sm font-semibold text-ink">
              When are you usually available? <span className="font-normal text-muted">(Pick at least one)</span>
            </label>
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-4">
              {DAY_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  onClick={() => toggleDay(option.value)}
                  className={`rounded-lg border px-4 py-3 text-sm font-medium transition-all ${
                    preferredDays.includes(option.value)
                      ? "border-brand bg-brand text-white"
                      : "border-line bg-white text-ink hover:border-brand/30 hover:bg-brand/5"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {/* Radius */}
          <div>
            <label className="mb-3 block text-sm font-semibold text-ink">How far are you willing to travel?</label>
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-4">
              {RADIUS_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  onClick={() => setRadiusKm(option.value)}
                  className={`rounded-lg border px-4 py-3 text-sm transition-all ${
                    radiusKm === option.value
                      ? "border-brand bg-brand text-white"
                      : "border-line bg-white text-ink hover:border-brand/30 hover:bg-brand/5"
                  }`}
                >
                  <div className="font-semibold">{option.value} km</div>
                  <div className={`text-xs ${radiusKm === option.value ? "text-white/80" : "text-muted"}`}>
                    {option.label.split(" - ")[1]}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-8 flex items-center justify-between gap-4 border-t border-line pt-6">
          <p className="text-sm text-muted">Step 3 of 3</p>
          <button
            onClick={handleSubmit}
            disabled={!canSubmit || loading}
            className="flex items-center gap-2 rounded-lg bg-brand px-6 py-3 font-semibold text-white transition-colors hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="size-5 animate-spin" />
                Saving...
              </>
            ) : (
              "Complete setup"
            )}
          </button>
        </div>

        {!canSubmit && (interests.length === 0 || preferredDays.length === 0) && (
          <p className="mt-4 text-center text-sm text-muted">
            Please select at least one interest and availability option to continue
          </p>
        )}
      </div>
    </div>
  );
}
