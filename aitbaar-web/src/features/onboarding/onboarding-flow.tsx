"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Loader2, AlertCircle, ChevronRight } from "lucide-react";
import { LocationStep } from "./steps/location-step";
import { PreviewStep } from "./steps/preview-step";
import { PreferencesStep } from "./steps/preferences-step";
import { completeOnboarding } from "./actions";

export interface OnboardingState {
  step: "location" | "preview" | "preferences" | "complete";
  location?: {
    latitude: number;
    longitude: number;
    city?: string;
    neighborhood?: string;
    precision: "exact" | "approximate" | "manual";
  };
  interests?: string[];
  preferredDays?: string[];
  radiusKm?: number;
  intent?: "ATTEND_EVENTS" | "HOST_EVENTS" | "BOTH";
}

interface Props {
  user: { id: string; name: string; email: string };
}

export function OnboardingFlow({ user }: Props) {
  const router = useRouter();
  const [state, setState] = useState<OnboardingState>({ step: "location" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLocationConfirm = (location: NonNullable<OnboardingState["location"]>) => {
    setState((prev) => ({ ...prev, location, step: "preview" }));
  };

  const handlePreviewNext = () => {
    setState((prev) => ({ ...prev, step: "preferences" }));
  };

  const handlePreferencesComplete = async (prefs: {
    interests: string[];
    preferredDays: string[];
    radiusKm: number;
    intent: "ATTEND_EVENTS" | "HOST_EVENTS" | "BOTH";
  }) => {
    setLoading(true);
    setError(null);

    try {
      const result = await completeOnboarding({
        latitude: state.location!.latitude,
        longitude: state.location!.longitude,
        city: state.location?.city,
        neighborhood: state.location?.neighborhood,
        locationPrecision: state.location!.precision,
        radiusKm: prefs.radiusKm,
        interests: prefs.interests,
        preferredDays: prefs.preferredDays,
        intent: prefs.intent,
      });

      if (result.success) {
        setState((prev) => ({ ...prev, step: "complete" }));
        // Redirect after a brief moment
        setTimeout(() => {
          router.push(result.redirectTo || "/");
        }, 1500);
      } else {
        setError(result.error || "Failed to save preferences");
        setLoading(false);
      }
    } catch (err) {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  };

  if (state.step === "complete") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface px-4">
        <div className="w-full max-w-md space-y-6 text-center">
          <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-brand text-white">
            <MapPin className="size-8" />
          </div>
          <h1 className="text-2xl font-bold text-ink">You're all set!</h1>
          <p className="text-muted">Redirecting to your personalized feed...</p>
          <div className="flex justify-center">
            <Loader2 className="size-6 animate-spin text-brand" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface">
      <div className="mx-auto max-w-4xl px-4 py-8">
        {/* Progress indicator */}
        <div className="mb-8 flex items-center justify-center gap-2">
          {["location", "preview", "preferences"].map((s, i) => (
            <div key={s} className="flex items-center">
              <div
                className={`flex size-8 items-center justify-center rounded-full text-sm font-semibold transition-colors ${
                  state.step === s
                    ? "bg-brand text-white"
                    : ["location", "preview", "preferences"].indexOf(state.step) > i
                      ? "bg-brand/20 text-brand"
                      : "bg-line text-muted"
                }`}
              >
                {i + 1}
              </div>
              {i < 2 && <ChevronRight className="mx-1 size-4 text-muted" />}
            </div>
          ))}
        </div>

        {error && (
          <div className="mb-6 flex items-center gap-2 rounded-lg border border-bad bg-bad-soft px-4 py-3 text-sm text-bad">
            <AlertCircle className="size-4 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {state.step === "location" && <LocationStep onConfirm={handleLocationConfirm} userName={user.name} />}
        {state.step === "preview" && state.location && (
          <PreviewStep location={state.location} onNext={handlePreviewNext} />
        )}
        {state.step === "preferences" && state.location && (
          <PreferencesStep onComplete={handlePreferencesComplete} loading={loading} />
        )}
      </div>
    </div>
  );
}
