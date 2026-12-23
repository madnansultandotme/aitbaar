# Organizers, public pages and platform administration

## Areas and routes

| Area | Route | Who |
| --- | --- | --- |
| Organizer dashboard | `/organizer`, `/organizer/events`, `/organizer/templates`, `/organizer/certificates`, `/organizer/profile` | `HOST` |
| Platform admin | `/admin`, `/admin/organizers`, `/admin/organizers/{id}`, `/admin/events`, `/admin/events/{id}`, `/admin/certificates`, `/admin/audit-logs` | `ADMIN` |
| Organizer public page | `/o/{slug}` | Anyone |
| Event public page | `/o/{slug}/{event-slug}` | Anyone, once the event is published |
| Check-in | `/attendance/{token}` | People given the link or QR code |

`/dashboard` redirects a signed-in user to the correct area for their role.

## Organizer public page

Every organizer gets a page at `/o/{slug}` the moment they sign up (and on first dashboard visit for older accounts). It
shows the display name, location, website and bio, and lists published events. It never shows an email address or phone
number. Organizers edit it at `/organizer/profile`.

- The address is unique and editable. Event links keep working if it changes: `/o/{old-slug}/{event}` redirects to the
  current address.
- Website links must be `http` or `https`. Other schemes are rejected, because the value is rendered as a public link.

## Event public page

`/o/{slug}/{event-slug}` shows the name, organizer, date, time, location and description, whether check-in is open, and
a link to the certificate portal when certificates are enabled. Multi-day events also show the schedule (day number,
date, label, times) and the date range. Day tokens are never included.

- When the organizer turns registration on, the page has a **Registration** card with a Register (or Join waitlist)
  button, the visible ticket types and their availability. A participant signed in to `/certificates` sees their own
  status there instead. See [registration.md](registration.md).
- Draft events are not public (404). Publishing makes the page live.
- The page deliberately does **not** contain the check-in link. The check-in token is what stops people who are not at
  the event from checking in, so publishing it would defeat it.

## What the organizer sees

On the event's Overview tab, a **Share this event** card shows both links side by side:

- **Public event page**: copy, open, download a QR code. Shows whether it is live.
- **Check-in link and QR code**: copy, open, download. **Show on screen** opens a large QR page for a projector or a
  printed sign, with a live count of people checked in and an open/close control. In per-day link mode there is one
  link and QR per day, and the screen page takes `?day=`.

The same shortcuts appear in the event header, in the events list, and on the dashboard while check-in is open.

## Platform admin

The admin does not run events. It oversees the platform:

- **Overview**: organizers, new and suspended counts, events, registrations, check-ins, certificates, live check-ins,
  newest organizers and events, and the latest audit entries.
- **Organizers**: search and open any organizer to see their events and history, and to **suspend** or **reactivate**
  them.
- **Events**: every event with its organizer, filterable by status. The event page is read-only and never shows the
  check-in link.
- **Certificates**: every certificate, with search and **revoke**.
- **Audit logs**: append-only.

### Suspension

Suspending an organizer signs them out immediately, blocks sign-in, takes their public pages offline (404) and switches
off check-in for their events. Nothing is deleted: issued certificates remain valid and keep verifying unless the admin
revokes them, and reactivating restores everything. Both actions are written to the audit log (`ORGANIZER_SUSPENDED`,
`ORGANIZER_REACTIVATED`) with the optional reason.
