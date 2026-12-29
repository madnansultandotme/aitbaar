# Community reputation

Aitbaar reputation is based on real participation and completed community impact. A registration alone, a certificate, an event page view, or a client-side action never earns reputation.

## Valid attendance

An attendance contributes when the attendance record is `PRESENT`, its day belongs to the same event, and the participant has a `GOING` registration for that day. Reputation excludes draft and cancelled events and events hosted by suspended, deleted, anonymized, or non-host accounts. The event's completion status is also required for organizer and event impact.

Participant event totals use distinct event IDs. Checking in on multiple days of a multi-day event still counts as one attended event; it does not multiply event or organizer reach. Attendance reliability likewise treats an eligible registration as one event-level opportunity and considers the participant present if they attended at least one registered day.

## Event categories

Events use the `EventCategory` taxonomy in `src/lib/events/categories.ts`:

- Technology
- Business
- Education
- Arts & culture
- Community
- Health & wellness
- Science
- Career
- Social impact
- Other

`OTHER` is the safe default for existing and uncategorized events and does not count toward category diversity. `EVENT_EXPLORER` unlocks after verified attendance across five distinct non-`OTHER` categories.

## Finalized attendance reliability

When an event transitions to `COMPLETED`, the application atomically records `attendanceEligibleAt` for each `GOING` registration that has at least one registered day. That marker preserves the confirmed-roster denominator as it existed at completion. It does not store one record per event day.

For each eligible participant/event pair, attendance is successful when at least one matching registered day has a valid `PRESENT` record. An event can therefore contribute no more than one numerator and one denominator unit per participant, even when it spans multiple days.

- Participant reliability is attended finalized events divided by finalized eligible events. `EVERY_SEAT_COUNTS` requires at least 10 eligible events and a rate of at least 95%.
- Organizer reliability is valid attending registrations divided by finalized eligible registrations over qualifying completed public events. `TRUSTED_HOST` requires at least three qualifying events, 30 eligible places, and at least 85% attendance.
- `FULL_HOUSE` requires at least three qualifying events, each with at least 10 eligible places and at least 90% attendance.

The snapshot is immutable after completion: registration imports, registration status changes, event edits, and attendance changes must not alter the denominator or post-completion attendance evidence. Historical completed events are **not backfilled** because their confirmed roster at completion is not reliably reconstructable. Such events can still qualify for attendance-based reputation, but they do not provide an attendance-rate denominator. Interfaces show the rate as unavailable rather than as zero when no snapshot exists.

Cancellation is an event lifecycle state, separate from a guest cancelling their own registration. Cancelled events are excluded from participant reliability, organizer impact, event rankings, and achievement metrics.

## Participant reputation

For the selected leaderboard period:

`score = (10 × distinct events attended) + (5 × distinct active organizers, capped at 20) + (2 × distinct active calendar months, capped at 12) + (2 × distinct non-OTHER categories, capped at 5)`.

A participant's leaderboard profile is private by default. They must explicitly opt in and set a public display name. Public output contains no email, participant ID, or event-by-event attendance detail. Achievements and their unlock timestamps are lifetime records; period filters change ranking metrics, not previously earned badges.

## Organizer impact

Only completed, public-page-enabled events with valid attendance qualify. Suspended, deleted, anonymized, or non-host accounts are excluded. The score is calculated as:

`impact = (2 × distinct attendees, capped at 1,000) + (5 × repeat attendees across multiple qualifying events, capped at 100) + (5 × qualifying events, capped at 10) + attendance-quality bonus`.

The attendance-quality bonus is the rounded verified attendance percentage across the qualifying events with a saved completion roster, from 0 to 100 points. It is zero when no finalized denominator exists. This denominator-aware bonus avoids treating historical records without a roster snapshot as zero attendance. Unique reach and repeat participation outweigh event volume; event-count points are capped. Scores are derived server-side and cannot be edited by organizers.

## Event leaderboard

Only completed, public events hosted by an active host and with at least one valid attendee are included. Events rank by distinct verified attendees, then scheduled event date, then a stable event ID. Where a completion roster snapshot exists, the result also shows its verified-attendance percentage and denominator. Registration totals and certificate counts are not ranking signals.

## Period filters

- Participant leaderboard periods use `Attendance.checkedInAt`.
- Organizer and event periods use `Event.completedAt`; legacy completed events with no timestamp fall back to their scheduled event date.
- Achievement thresholds and public-profile reputation are lifetime, not period-scoped.

## Persistence and calculation

Metric and score calculations are server-side SQL aggregations over attendance, event, registration, and registration-day records. The system does not store mutable score counters. Achievement definitions and thresholds live in `src/lib/reputation/scoring.ts`. Participant unlocks are reconciled against current valid attendance after attendance changes, event completion, and cancellation; participant rows are locked during reconciliation so concurrent check-ins cannot leave stale unlock state. Unique participant/key and organizer/key constraints plus `skipDuplicates` prevent duplicate unlocks. Database and period-filter caveats are also listed in [database.md](database.md).
