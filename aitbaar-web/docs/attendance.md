# Attendance

Every event has one or more **days** (`EventDay`). A single-day event is an event with exactly one day, so there
is one code path. Attendance is recorded per day.

## Check-in links

The organizer picks a `checkInMode` per event:

- `EVENT_LINK`: one link, `/attendance/{event token}`, for the whole event. It resolves to the single day that is
  open right now. Only one day may be open at a time in this mode (opening a second returns a CONFLICT naming the
  open day).
- `DAY_LINKS`: one link per day, `/attendance/{day token}`. Several days may be open in parallel.

Each token is a random 10-character base62 string. In `EVENT_LINK` mode only `Event.attendanceToken` resolves.
In `DAY_LINKS` mode only `EventDay.attendanceToken` resolves. Any other combination is an invalid link, so old
links stop working after a mode switch. The mode can only be switched while no day is open.

The links and QR codes are on the organizer's Attendance tab, the Share card, and the "Show on screen" page
(`/api/events/{id}/qr?day={dayId}` downloads a QR). The public event page never shows the check-in link.

## Check-in rules (`markAttendance`)

Evaluated server-side in this order; the client decides nothing:

1. Token format valid and resolves under the event's current mode → otherwise "Invalid attendance link."
2. The resolved day is `OPEN` → otherwise "Attendance is currently closed."
3. Email valid, normalised (trim, lower-case).
4. Participant is registered for **this** event with status `GOING` → otherwise "This email is not registered for
   this event." Pending, waitlisted and not-going guests get the same answer as unknown emails
   (see [registration.md](registration.md)). Manual attendance is limited to `GOING` guests too.
5. Insert attendance. `UNIQUE(dayId, participantId)` rejects duplicates → "Your attendance has already been recorded."

The response includes `dayNumber`, `totalDays` and `dayLabel` so the participant sees which day was recorded.

Rate limits: 10 requests/minute per IP and 5 per email per day per 5 minutes (key `${dayId}:${email}`).

## Workflow

`DRAFT → PUBLISHED → (ONGOING) → ATTENDANCE_OPEN ⇄ ATTENDANCE_CLOSED → COMPLETED` (`src/features/events/state.ts`).
The event status machine is unchanged. `Event.attendanceStatus` is derived: it is `OPEN` if any day is open
(`syncAttendanceState` in `src/server/services/event-days.ts`). Days are opened and closed individually.
Completing an event closes every day. Attendance can be reopened after closing.

## Dashboard and corrections

Registered, present, absent and attendance rate, plus per-day counts, people who attended all days, and people
who attended some days. Filters: all, present, absent, complete (attended the required days), partial; and a day
selector. Search and pagination are 25 per page. Manual corrections target one day, are limited to participants
registered for the event, and write `ATTENDANCE_MANUALLY_UPDATED` audit entries with the before and after state.
CSV export neutralises spreadsheet formula injection. Multi-day exports have `day_N`, `day_N_checked_in_at`,
`days_attended` and `total_days` columns. Single-day exports keep `attendance` and `checked_in_at`.
