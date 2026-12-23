# Registration

Guests can register for an event from its public page, modelled on Luma. CSV import keeps working alongside it.
Registration is off by default and is turned on per event on the organizer's **Registration** tab.

Code: rules in `src/lib/registration/` (no database access), services in
`src/server/services/registration.service.ts` (submit, decisions, cancelling) and
`registration-settings.service.ts` (settings, ticket types, questions).

## Guest statuses

| Status | Meaning | Can check in and get certificates | Can sign in to `/certificates` |
| --- | --- | --- | --- |
| `GOING` | Confirmed | Yes | Yes |
| `PENDING` | Waiting for the organizer's approval | No | Yes, to see the status |
| `WAITLIST` | The event was full when they registered | No | Yes, to see the status |
| `NOT_GOING` | `notGoingReason` is `DECLINED` (organizer) or `CANCELLED` (guest or organizer) | No | No |

Only `GOING` counts as registered: check-in, manual attendance, certificate eligibility, the attendance table and
every "registered" count filter on it. CSV imports are always `GOING` with `source = IMPORT`; form registrations
have `source = FORM`.

## Ticket types

Every event has at least one ticket type. New events get "Standard", and the migration gave every existing event
one. A ticket type has a name, an optional description, an optional capacity, an optional sales start and end time,
**Require approval** and a hidden flag. All tickets are free in this version (see `docs/future/payments.md`).

- With one visible ticket type, guests do not see its name.
- A ticket with registrations can be hidden but not deleted. At least one ticket must stay visible.
- Sales end is exclusive: at the exact end instant the ticket is no longer on sale.
- Sales times are entered in the organizer's browser time zone and stored as UTC instants.

## Capacity and the waitlist

Only `GOING` guests use up seats.

- **Event capacity** limits the whole event. **Ticket capacity** limits one ticket, which shows "Sold out" when full.
- The optional **over-capacity waitlist** is event-wide. It starts only when the event is full, or when no visible
  ticket is on sale and at least one is sold out. A sold-out ticket while another is on sale is just "Sold out".
- Nobody is moved to `GOING` past either capacity, whether by the form, an approval or a status change.
- Freed seats are not refilled automatically. The organizer approves guests from the waitlist.
- CSV imports ignore capacity (it is the organizer's own list). The guest list warns when the event is over capacity.

Every change that can take or free a seat runs in a transaction that locks the event row
(`SELECT … FOR UPDATE`), then counts `GOING` guests and writes. Two guests can never take the same last seat.

## When registration is open

`registrationState` returns `OPEN`, `WAITLIST`, `FULL` or `CLOSED`. It is closed when:

- the organizer switched registration off, or the organizer is suspended;
- the event is a draft or completed;
- the event's last day has passed (a deliberate difference from Luma, which stays open);
- no visible ticket is on sale or sold out (all are outside their sales window).

## The form

A **Register** button (or **Join waitlist**) on `/o/{slug}/{event}` opens the form in a dialog. No account or sign-in.

- Name and email are always required. Phone, organization and role are each required, optional or not asked.
- Custom question types: short text, long text, choose one, choose multiple, checkbox, terms (text or link, optional
  "open before accepting", optional typed signature), website, social profile (Instagram, X, LinkedIn, YouTube),
  number (optional min, max, whole numbers) and date.
- Website and social answers are normalised to `https` links; social answers accept a handle or a link on that
  platform only. Answers to questions that are not on the form are rejected.
- Answers are stored on `Registration.answers` as `[{ questionId, label, type, value }]`. The label is a snapshot.
- A question's type is locked once it has answers. A question with answers can be deleted: its answers stay visible on
  each guest but drop out of future CSV exports, as in Luma.
- Settings and ticket changes apply to new registrations only. Existing guests keep their status and answers.

After submitting, the dialog shows "You're in", "Pending approval" or "You're on the waitlist" with the registration
ID. A participant signed in to `/certificates` sees their status on the event page instead of the Register button.

## Repeat registrations

- A guest who is `GOING`, `PENDING` or `WAITLIST` gets "You have already registered for this event." (as in Luma).
- A guest the organizer declined cannot register again through the form and is asked to contact the organizer.
- A guest who cancelled can register again. The same row is updated (one registration per person per event).
- An existing participant keeps their stored name and details: the form never rewrites a record other events use.

## Organizer guest list

The Participants tab has Luma-style tabs with counts (Going, Pending, Waitlist, Not going, Checked in, Not checked
in), a ticket filter, an attendance filter, sorting (newest registrations by default, name, email, latest check-in)
and search by name, email, email domain, organization or registration ID.

- **View** opens a guest's details and answers, including answers to deleted questions.
- **Approve** and **Decline** for pending and waitlisted guests; **Approve all pending** approves oldest first while
  seats remain on the event and the guest's ticket, and reports how many are left.
- Any status can be changed. A guest who already has certificates stays `GOING`.
- Every decision writes `REGISTRATION_STATUS_CHANGED` with the old and new status.

**CSV export** downloads all guests, or the current filter. Columns: `registration_id, name, email, phone,
organization, role, ticket_type, status, not_going_reason, source, registered_at, checked_in`, then the attendance
columns (`attendance, checked_in_at` for one day; `day_N, day_N_checked_in_at, days_attended, total_days` for
several), then one column per current question. Repeated labels get a ` (2)` suffix and every cell, including
headers, is neutralised against spreadsheet formulas.

The CSV import preview flags existing pending and waitlisted guests so the organizer approves them instead.

## Guest cancelling

Guests cancel from `/certificates` after the usual email code sign-in. This is on by default
(`allowGuestCancel`) and can be turned off. Cancelling is blocked once the guest has checked in on any day.
It writes `REGISTRATION_CANCELLED`.

## Security

- Rate limits: 10 submissions per IP per 10 minutes, 5 per email per event per 10 minutes, 10 cancellations per
  participant per 10 minutes.
- A hidden honeypot field: a filled one returns a generic success and writes nothing.
- Registration never signs anyone in. Signing in on registration would let anyone open another person's certificates
  by typing their email, so the portal still needs the email code.
- The public event data has its own explicit field list: state, visible tickets (name, description, availability,
  sales times, approval), visible questions and field settings. No counts, capacities or guest data.
- Check-in gives pending and not-going guests the same answer as unknown emails.

## Differences from Luma

- Cancelling needs the `/certificates` sign-in code (Luma guests have accounts).
- Registration closes after the event's last day.
- No confirmation, pending or declined emails yet (SMTP is not configured). Status shows on the event page and in
  the portal.
- No paid tickets yet (`docs/future/payments.md`) and no group registration (`docs/future/group-registration.md`).
