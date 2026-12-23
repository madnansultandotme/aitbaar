# Future: group registration

Status: design only. Today one registration is one person.

## Goal

One person (the buyer) registers several guests in one go, for example a teacher registering a class. Each guest
gets their own place, check-in and certificates.

## How it would work

- The organizer turns on **Group registration** per event and sets a maximum group size (for example 10), and
  optionally a maximum quantity per ticket type.
- The form asks for the buyer's name and email, then a quantity per ticket, then a name and email for each guest.
  Custom questions are asked per guest (each guest's own answers), with an option to copy the buyer's answers.
- The whole group is written in one transaction under the event lock. Every guest takes one seat on the event and on
  their ticket. If the group does not fit, the submission is refused (or the whole group joins the waitlist), never
  split silently.

## Fit with the current model

- `Registration` stays unique on `(eventId, participantId)`: each guest still has exactly one registration per event,
  because each guest is their own `Participant` (by email). Group registration needs distinct emails per guest.
- Add `RegistrationGroup` (id, eventId, buyerParticipantId, createdAt) and `Registration.groupId` (nullable).
  The buyer may or may not be one of the guests.
- Duplicate rules apply per guest: a guest who is already `GOING`, `PENDING` or `WAITLIST` makes the submission
  fail with that email named, so the buyer can remove them. Declined guests cannot be added.
- Statuses are per guest, so the organizer can approve or decline individuals, with an "Approve group" shortcut.
- Check-in and certificates are per guest, unchanged, using each guest's own email.
- The buyer sees the group in `/certificates` (they can cancel the guests they added, before each guest checks in).
- CSV export stays one row per guest, with `group_id` and `buyer_email` columns.

## Open questions

- Must every guest have their own email, or can the buyer's email stand in (which would break per-person check-in
  and certificates)?
- Should a group that does not fit join the waitlist as a whole, or be refused?
- With paid tickets, the buyer pays once for the group (see `docs/future/payments.md`).
