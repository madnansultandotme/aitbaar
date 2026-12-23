/**
 * Completion certificate rules. Pure functions, no database access.
 *
 * - A completion certificate only makes sense for events with at least two days.
 * - By default a participant must attend every day. An organizer may lower the requirement to a
 *   minimum between 2 and the number of days.
 * - With the default (every day) the certificate is available as soon as the last required day is
 *   attended. With a lower minimum it waits until the organizer marks the event completed, so nobody
 *   receives a "2 of 3 days" certificate and then attends the third day.
 */

export const MIN_COMPLETION_DAYS = 2;

/** Completion certificates need at least two days. */
export function completionOffered(totalDays: number): boolean {
  return totalDays >= MIN_COMPLETION_DAYS;
}

/** Number of attended days required. null means every day. */
export function requiredDays(totalDays: number, minDays: number | null | undefined): number {
  if (minDays == null) return totalDays;
  return Math.min(totalDays, Math.max(MIN_COMPLETION_DAYS, minDays));
}

/** Returns an error message for an unusable minimum, or null when it is acceptable (null/undefined = every day). */
export function validateMinDays(minDays: number | null | undefined, totalDays: number): string | null {
  if (minDays == null) return null;
  if (!Number.isInteger(minDays)) return "The minimum number of days must be a whole number.";
  if (totalDays < MIN_COMPLETION_DAYS) return "A completion certificate needs an event with at least two days.";
  if (minDays < MIN_COMPLETION_DAYS) return `The minimum must be at least ${MIN_COMPLETION_DAYS} days.`;
  if (minDays > totalDays) return `The minimum cannot be more than the ${totalDays} days of the event.`;
  return null;
}

export interface CompletionProgress {
  required: number;
  attended: number;
  total: number;
  /** The participant has attended enough days. */
  requirementMet: boolean;
  /** Enough days attended, but the certificate waits for the organizer to complete the event. */
  waitingForEventCompletion: boolean;
  /** The participant can generate the certificate now (ignoring switches, templates and registration). */
  available: boolean;
  /** Days still needed to meet the requirement. */
  missing: number;
}

export function completionProgress(input: {
  attended: number;
  totalDays: number;
  minDays: number | null | undefined;
  eventCompleted: boolean;
}): CompletionProgress {
  const required = requiredDays(input.totalDays, input.minDays);
  const attended = Math.max(0, Math.min(input.attended, input.totalDays));
  const requirementMet = attended >= required;
  const needsCompletion = required < input.totalDays;
  return {
    required,
    attended,
    total: input.totalDays,
    requirementMet,
    waitingForEventCompletion: requirementMet && needsCompletion && !input.eventCompleted,
    available: requirementMet && (!needsCompletion || input.eventCompleted),
    missing: Math.max(0, required - attended),
  };
}

/** "Attended 3 of 3 days". */
export function attendanceSummaryText(attended: number, totalDays: number): string {
  return `Attended ${attended} of ${totalDays} ${totalDays === 1 ? "day" : "days"}`;
}

/** Plain-language sentence for the organizer's settings page. */
export function completionRuleText(totalDays: number, minDays: number | null | undefined): string {
  const required = requiredDays(totalDays, minDays);
  return required >= totalDays ? `attending all ${totalDays} days` : `attending at least ${required} of ${totalDays} days`;
}
