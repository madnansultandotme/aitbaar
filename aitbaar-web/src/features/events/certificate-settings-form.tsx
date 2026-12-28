"use client";

import { useActionState, useState } from "react";
import { Button, Field, Select } from "@/components/ui";
import { FormMessage, submitKeepingValues } from "@/components/client";
import { completionOffered, completionRuleText, MIN_COMPLETION_DAYS } from "@/lib/certificates/completion";
import { certificateSettingsAction } from "./actions";

interface Props {
  eventId: string;
  totalDays: number;
  day: { enabled: boolean; templateId: string | null };
  completion: { enabled: boolean; templateId: string | null; minDays: number | null };
  templates: { id: string; name: string }[];
  days?: { id: string; dayNumber: number; label: string | null; templateId: string | null }[];
}

/** What participants can earn with the current choices, in plain words. */
function summary(totalDays: number, dayOn: boolean, completionOn: boolean, minDays: number | null): string {
  const multi = totalDays > 1;
  const parts: string[] = [];
  if (dayOn) parts.push(multi ? "a certificate for each day they attend" : "a certificate when they attend");
  if (completionOn && multi) parts.push(`a completion certificate for ${completionRuleText(totalDays, minDays)}`);
  if (parts.length === 0) return "Participants cannot generate any certificate for this event yet.";
  return `Participants can get ${parts.join(", and ")}.`;
}

export function CertificateSettingsForm({ eventId, totalDays, day, completion, templates, days }: Props) {
  const [state, action, pending] = useActionState(certificateSettingsAction.bind(null, eventId), null);
  const multi = completionOffered(totalDays);
  const hasMultipleDays = totalDays > 1;

  const [dayOn, setDayOn] = useState(day.enabled);
  const [usePerDayTemplates, setUsePerDayTemplates] = useState(
    hasMultipleDays && days && days.some((d) => d.templateId !== null)
  );
  const [completionOn, setCompletionOn] = useState(completion.enabled);
  const [rule, setRule] = useState<"all" | "minimum">(completion.minDays != null ? "minimum" : "all");
  const [minDays, setMinDays] = useState(String(completion.minDays ?? Math.max(MIN_COMPLETION_DAYS, totalDays - 1)));

  const effectiveMin = rule === "minimum" ? Number(minDays) || null : null;
  const templateOptions = (
    <>
      <option value="">No template selected</option>
      {templates.map((t) => (
        <option key={t.id} value={t.id}>{t.name}</option>
      ))}
    </>
  );

  return (
    <form onSubmit={submitKeepingValues(action)} className="space-y-6">
      <FormMessage state={state} />
      <input type="hidden" name="hasCompletion" value={multi ? "1" : "0"} />
      <input type="hidden" name="usePerDayTemplates" value={usePerDayTemplates ? "1" : "0"} />

      <p className="rounded-md border border-line bg-surface px-4 py-3 text-sm" role="status" aria-live="polite">
        {summary(totalDays, dayOn, multi && completionOn, effectiveMin)}
      </p>

      <div className={`grid gap-6 ${multi ? "lg:grid-cols-2" : ""}`}>
        <fieldset className="space-y-4 rounded-lg border border-line p-4">
          <legend className="px-1 text-sm font-semibold">{multi ? "Day certificates" : "Certificate"}</legend>
          <p className="text-sm text-muted">
            {multi
              ? "One certificate for every day the participant attends. Available right after that day's attendance is recorded."
              : "Participants who are registered and marked present can generate this certificate."}
          </p>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="dayEnabled" checked={dayOn} onChange={(e) => setDayOn(e.target.checked)} className="mt-0.5 size-4 accent-brand" />
            <span className="font-medium">{multi ? "Offer a certificate for each day" : "Allow participants to generate certificates"}</span>
          </label>

          {hasMultipleDays && (
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={usePerDayTemplates}
                onChange={(e) => setUsePerDayTemplates(e.target.checked)}
                className="mt-0.5 size-4 accent-brand"
              />
              <span className="font-medium">Use different certificate template for each day</span>
            </label>
          )}

          {!usePerDayTemplates && (
            <Field label="Template" htmlFor="dayTemplateId" hint={multi ? 'Add the "Day" field to the template to print which day it is for.' : undefined}>
              <Select id="dayTemplateId" name="dayTemplateId" defaultValue={day.templateId ?? ""}>
                {templateOptions}
              </Select>
            </Field>
          )}

          {usePerDayTemplates && hasMultipleDays && days && (
            <div className="space-y-3">
              <p className="text-sm font-medium">Certificate templates per day:</p>
              {days.map((d) => (
                <Field
                  key={d.id}
                  label={`Day ${d.dayNumber}${d.label ? ` - ${d.label}` : ""}`}
                  htmlFor={`dayTemplate_${d.id}`}
                >
                  <Select id={`dayTemplate_${d.id}`} name={`dayTemplate_${d.id}`} defaultValue={d.templateId ?? ""}>
                    {templateOptions}
                  </Select>
                </Field>
              ))}
            </div>
          )}
        </fieldset>

        {multi && (
          <fieldset className="space-y-4 rounded-lg border border-line p-4">
            <legend className="px-1 text-sm font-semibold">Completion certificate</legend>
            <p className="text-sm text-muted">One certificate for the whole event, for participants who attended enough days.</p>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" name="completionEnabled" checked={completionOn} onChange={(e) => setCompletionOn(e.target.checked)} className="mt-0.5 size-4 accent-brand" />
              <span className="font-medium">Offer a completion certificate</span>
            </label>
            <Field label="Template" htmlFor="completionTemplateId" hint='Add the "Days attended" field to the template to print how many days were attended.'>
              <Select id="completionTemplateId" name="completionTemplateId" defaultValue={completion.templateId ?? ""}>
                {templateOptions}
              </Select>
            </Field>

            <div role="radiogroup" aria-label="Days required" className="space-y-3 text-sm">
              <label className="flex items-start gap-3">
                <input type="radio" name="completionRule" value="all" checked={rule === "all"} onChange={() => setRule("all")} className="mt-1 size-4 accent-brand" />
                <span>
                  <span className="font-medium">Attend all {totalDays} days</span>
                  <span className="block text-muted">Available right after the participant&apos;s last day.</span>
                </span>
              </label>
              <label className="flex items-start gap-3">
                <input type="radio" name="completionRule" value="minimum" checked={rule === "minimum"} onChange={() => setRule("minimum")} className="mt-1 size-4 accent-brand" />
                <span className="flex-1">
                  <span className="font-medium">Attend at least</span>{" "}
                  <select
                    name="completionMinDays"
                    value={minDays}
                    disabled={rule !== "minimum"}
                    onChange={(e) => setMinDays(e.target.value)}
                    aria-label="Minimum days"
                    className="mx-1 min-h-9 rounded-md border border-line bg-white px-2 disabled:bg-surface"
                  >
                    {Array.from({ length: totalDays - MIN_COMPLETION_DAYS + 1 }, (_, i) => MIN_COMPLETION_DAYS + i).map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>{" "}
                  <span className="font-medium">of {totalDays} days</span>
                  <span className="block text-muted">Available after you mark the event completed, so nobody gets a certificate for fewer days than they end up attending.</span>
                </span>
              </label>
            </div>
          </fieldset>
        )}
      </div>

      <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save certificate options"}</Button>
    </form>
  );
}
