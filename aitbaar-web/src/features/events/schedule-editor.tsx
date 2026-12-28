"use client";

import { Plus, Trash2 } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { Button, Field, Input, Notice } from "@/components/ui";
import { formatDateOnly, generateDateRange, MAX_EVENT_DAYS, parseDateOnly } from "@/lib/events/schedule";

export interface ScheduleRow {
  /** Present for a day that already exists. Sent back so the server updates it instead of replacing it. */
  id?: string;
  date: string; // yyyy-mm-dd
  label: string;
  startTime: string;
  endTime: string;
}

const emptyRow = (date = ""): ScheduleRow => ({ date, label: "", startTime: "", endTime: "" });
const addDays = (date: string, n: number) => {
  const d = parseDateOnly(date);
  return d ? formatDateOnly(new Date(d.getTime() + n * 86_400_000)) : "";
};

/**
 * Edits an event's schedule: one day, or several. Rows are serialised to a hidden `days` field and checked
 * again on the server, so this component only has to be convenient, not trusted.
 */
export function ScheduleEditor({
  initial,
  lockedIds = [],
  showCheckInMode = false,
}: {
  initial?: ScheduleRow[];
  /** Ids of days that have check-ins or certificates and so cannot be removed. */
  lockedIds?: string[];
  /** Offer the check-in link choice (only when creating an event). */
  showCheckInMode?: boolean;
}) {
  const uid = useId();
  const [rows, setRows] = useState<ScheduleRow[]>(initial && initial.length > 0 ? initial : [emptyRow()]);
  const [multi, setMulti] = useState((initial?.length ?? 0) > 1);
  const [rangeStart, setRangeStart] = useState("");
  const [rangeEnd, setRangeEnd] = useState("");
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [modeError, setModeError] = useState<string | null>(null);
  const [checkInMode, setCheckInMode] = useState<"EVENT_LINK" | "DAY_LINKS">("EVENT_LINK");

  const locked = useMemo(() => new Set(lockedIds), [lockedIds]);
  const update = (index: number, patch: Partial<ScheduleRow>) =>
    setRows((rs) => rs.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  // Day numbers follow date order, which is how the server numbers them.
  const numbers = useMemo(() => {
    const order = rows.map((r, i) => ({ i, date: r.date })).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.i - b.i));
    const map = new Map<number, number>();
    order.forEach((o, rank) => map.set(o.i, rank + 1));
    return map;
  }, [rows]);

  function applyRange() {
    const result = generateDateRange(rangeStart, rangeEnd);
    if (!result.ok) return setRangeError(result.error);
    setRangeError(null);
    // Keep anything already entered for a date that stays in the range.
    const byDate = new Map(rows.filter((r) => r.date).map((r) => [r.date, r]));
    const next = result.dates.map((date) => byDate.get(date) ?? emptyRow(date));
    // Existing days that fall outside the new range stay in the list so they are not silently removed.
    const outside = rows.filter((r) => r.id && !result.dates.includes(r.date));
    const merged = [...next, ...outside].sort((a, b) => a.date.localeCompare(b.date));
    if (merged.length > MAX_EVENT_DAYS) {
      setRangeError(`The selected range and preserved event days exceed the ${MAX_EVENT_DAYS}-day limit. Shorten the range and try again.`);
      return;
    }
    setRows(merged);
  }

  function addDay() {
    if (rows.length >= MAX_EVENT_DAYS) return;
    const last = [...rows].map((r) => r.date).filter(Boolean).sort().pop();
    setRows((rs) => [...rs, emptyRow(last ? addDays(last, 1) : "")]);
  }

  function chooseMode(next: boolean) {
    setModeError(null);
    if (!next && rows.slice(1).some((row) => row.id && locked.has(row.id))) {
      setModeError("Later days have check-ins or certificates. Keep multiple days to preserve those records.");
      return;
    }
    setMulti(next);
    if (!next) setRows((rs) => [rs[0] ?? emptyRow()]);
    else if (rows.length < 2) setRows((rs) => [...rs, emptyRow(rs[0]?.date ? addDays(rs[0].date, 1) : "")]);
  }

  const payload = JSON.stringify(
    rows.map((r) => ({ ...(r.id ? { id: r.id } : {}), date: r.date, label: r.label, startTime: r.startTime, endTime: r.endTime })),
  );

  return (
    <fieldset className="space-y-4">
      <legend className="mb-1 text-sm font-medium text-ink">Schedule</legend>
      <input type="hidden" name="days" value={payload} />

      {/* Toggle buttons rather than role="radio": a radio group promises arrow-key navigation these buttons do not have. */}
      <div role="group" aria-label="Number of days" className="inline-flex rounded-md border border-line p-0.5">
        {[
          { value: false, label: "Single day" },
          { value: true, label: "Multiple days" },
        ].map((o) => (
          <button
            key={o.label}
            type="button"
            aria-pressed={multi === o.value}
            onClick={() => chooseMode(o.value)}
            className={`min-h-9 rounded px-4 text-sm font-medium ${multi === o.value ? "bg-brand text-white" : "text-ink hover:bg-surface"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {modeError && <Notice tone="warn">{modeError}</Notice>}

      {multi && (
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="mb-3 text-sm font-medium">Quick fill from a date range</p>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="First day" htmlFor={`${uid}-rs`}>
              <Input id={`${uid}-rs`} type="date" value={rangeStart} onChange={(e) => setRangeStart(e.target.value)} />
            </Field>
            <Field label="Last day" htmlFor={`${uid}-re`}>
              <Input id={`${uid}-re`} type="date" value={rangeEnd} onChange={(e) => setRangeEnd(e.target.value)} />
            </Field>
            <Button type="button" variant="secondary" onClick={applyRange}>Create days</Button>
          </div>
          {rangeError && <div className="mt-3"><Notice tone="bad">{rangeError}</Notice></div>}
          <p className="mt-3 text-xs text-muted">Or add days one by one below. Days do not have to be consecutive.</p>
        </div>
      )}

      <ol className="space-y-3">
        {rows.map((row, index) => {
          const isLocked = row.id ? locked.has(row.id) : false;
          const num = numbers.get(index) ?? index + 1;
          return (
            <li key={row.id ?? `new-${index}`} className="rounded-lg border border-line p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="text-sm font-semibold">{multi ? `Day ${num}` : "Date and time"}</p>
                {multi && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-8 px-2 text-xs"
                    disabled={rows.length <= 1 || isLocked}
                    title={isLocked ? "This day already has check-ins or certificates" : undefined}
                    aria-label={`Remove day ${num}`}
                    onClick={() => setRows((rs) => rs.filter((_, i) => i !== index))}
                  >
                    <Trash2 className="size-4" aria-hidden /> Remove
                  </Button>
                )}
              </div>
              <div className={`grid gap-4 ${multi ? "sm:grid-cols-[1fr_1fr_1fr_1fr]" : "sm:grid-cols-3"}`}>
                <Field label="Date" htmlFor={`${uid}-d${index}`}>
                  <Input id={`${uid}-d${index}`} type="date" required value={row.date} onChange={(e) => update(index, { date: e.target.value })} />
                </Field>
                {multi && (
                  <Field label="Name (optional)" htmlFor={`${uid}-l${index}`}>
                    <Input
                      id={`${uid}-l${index}`}
                      value={row.label}
                      maxLength={60}
                      placeholder="e.g. Workshops"
                      onChange={(e) => update(index, { label: e.target.value })}
                    />
                  </Field>
                )}
                <Field label="Start time" htmlFor={`${uid}-s${index}`}>
                  <Input id={`${uid}-s${index}`} type="time" value={row.startTime} onChange={(e) => update(index, { startTime: e.target.value })} />
                </Field>
                <Field label="End time" htmlFor={`${uid}-e${index}`}>
                  <Input id={`${uid}-e${index}`} type="time" value={row.endTime} onChange={(e) => update(index, { endTime: e.target.value })} />
                </Field>
              </div>
              {isLocked && <p className="mt-3 text-xs text-muted">This day already has check-ins or certificates, so it can be changed but not removed.</p>}
            </li>
          );
        })}
      </ol>

      {multi && (
        <Button type="button" variant="secondary" onClick={addDay} disabled={rows.length >= MAX_EVENT_DAYS}>
          <Plus className="size-4" aria-hidden /> Add a day
        </Button>
      )}

      {multi && showCheckInMode && (
        <fieldset className="rounded-lg border border-line p-4">
          <legend className="px-1 text-sm font-medium">How will people check in?</legend>
          <input type="hidden" name="checkInMode" value={checkInMode} />
          <div className="mt-2 space-y-3">
            {[
              {
                value: "EVENT_LINK" as const,
                title: "One link and QR code for the whole event",
                text: "Print or share it once. You open one day at a time, and anyone scanning checks into the day that is open.",
              },
              {
                value: "DAY_LINKS" as const,
                title: "A separate link and QR code for each day",
                text: "Each day has its own private link, and days can be open at the same time. More links to manage.",
              },
            ].map((o) => (
              <label key={o.value} className="flex cursor-pointer items-start gap-3 text-sm">
                <input
                  type="radio"
                  name={`${uid}-mode`}
                  checked={checkInMode === o.value}
                  onChange={() => setCheckInMode(o.value)}
                  className="mt-1 size-4 accent-brand"
                />
                <span>
                  <span className="font-medium">{o.title}</span>
                  <span className="block text-muted">{o.text}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </fieldset>
  );
}
