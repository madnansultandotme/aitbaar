# Database

PostgreSQL (Neon) through Prisma 7. Schema: `prisma/schema.prisma`. Migrations: `prisma/migrations`.

```bash
npm run db:deploy      # apply migrations (production and CI)
npm run db:migrate     # create a migration in development
```

Prisma CLI uses `DIRECT_DATABASE_URL` (see `prisma.config.ts`); the app uses the pooled `DATABASE_URL`.

## Models

| Model | Notes |
| --- | --- |
| `User`, `Session`, `Account`, `Verification`, `rateLimit` | Better Auth tables. `User.role` is `ADMIN` or `HOST`. `User.suspendedAt` is set by the platform admin |
| `OrganizerProfile` | One per organizer: unique `slug` (the `/o/{slug}` address), display name, bio, website, location. Holds no private data |
| `Event` | Unique `slug` and `attendanceToken` (used in `EVENT_LINK` mode). `certificateCode` feeds certificate IDs. `checkInMode` is `EVENT_LINK` or `DAY_LINKS`. `date`, `startTime`, `endTime` mirror the first day. `category` is the discovery taxonomy (`OTHER` is the default and does not count toward category-diversity achievements). `completedAt` and `cancelledAt` record terminal lifecycle transitions. `certificateEnabled` and `certificateTemplateId` are the day certificate settings. `completionEnabled`, `completionTemplateId` and `completionMinDays` (null = every day) are the completion certificate settings |
| `EventDay` | One row per day: `dayNumber` (unique per event), `date`, optional `label`, `startTime`, `endTime`, `attendanceStatus`, nullable unique `attendanceToken` (used in `DAY_LINKS` mode). A single-day event has one row |
| `Participant` | Unique normalised `email`. Participants have no platform accounts |
| `Registration` | `UNIQUE(eventId, participantId)` and `UNIQUE(eventId, registrationId)`. `status` (`GOING`, `PENDING`, `WAITLIST`, `NOT_GOING`; only `GOING` counts as registered), `notGoingReason`, `source` (`IMPORT` or `FORM`), `ticketTypeId`, `answers` (JSON with label snapshots), `decidedAt`, `decidedById`, `cancelledAt`. `attendanceEligibleAt` snapshots a GOING registration into the event's reliability denominator when the event is completed; it is deliberately not backfilled. See [registration.md](registration.md) |
| `TicketType` | Per event: name, description, capacity, sales start and end, `requireApproval`, `hiddenAt`, position. Every event has at least one |
| `RegistrationQuestion` | Per event: type, label, help text, required, position and a per-type `config` JSON |
| `Attendance` | Has `dayId`. `UNIQUE(dayId, participantId)`, status currently only `PRESENT` (no `ABSENT`/no-show outcome) |
| `CertificateTemplate` | `configuration` JSONB, coordinates relative to the original image size. Referenced by events as the day template and as the completion template |
| `Certificate` | `UNIQUE(certificateId)`, `UNIQUE(eventId, participantId, certificateType, scope)`. `scope` is the day id or `"EVENT"`. `dayId` is set for day certificates. Completion certificates store `daysAttended` and `totalDays` |
| `AuditLog` | Append-only. No update or delete code path exists |
| `ParticipantAccess` | Hashed OTP codes and hashed participant session tokens |
| `Throttle` | Fixed-window rate limit counters |
| `Counter` | Atomic sequence for certificate IDs per event code and year |

## Integrity

- Foreign keys everywhere. Registration and attendance cascade with the event. Certificates are `Restrict`, so
  issued certificates cannot be deleted by deleting an event, participant or template.
- Indexes: `Event.slug`, `Event.attendanceToken` (unique), `Event(category, visibility, status, date)`, `Participant.email` (unique),
  `EventDay.attendanceToken` (unique), `EventDay(eventId, dayNumber)` (unique),
  `Registration(eventId)`, `Registration(eventId, attendanceEligibleAt)`, `Registration(participantId)`, `Attendance(eventId)`, `Attendance(participantId)`,
  `Certificate.certificateId` (unique), `Certificate(eventId)`, `Certificate(participantId)`.
- The Prisma client sets `transactionOptions` to `maxWait: 10000` and `timeout: 30000` (`src/lib/db/client.ts`).
  The 5 second default expired against remote Neon.
- The registration migration (`20261219000000_registration_and_tickets`) only adds things. It gives every existing
  event a "Standard" ticket type and attaches existing registrations to it as `GOING` / `IMPORT`.
  `Registration.ticketTypeId` uses `ON DELETE NO ACTION` (`20261219010000_ticket_fk_no_action`), so deleting an
  event cascades cleanly while deleting a ticket that still has registrations is refused.
- Seat-changing writes (registration, approval, cancelling) lock the event row with `SELECT … FOR UPDATE`.
- The multi-day migration (`20261217000000_multi_day_events`) is hand-written. It creates one `EventDay` per
  existing event and links existing attendance and certificates to it.
- The reputation quality migration adds event categories, completion/cancellation timestamps, `CANCELLED`, and
  an immutable eligible-registration marker. Existing completed events are intentionally not backfilled because
  their historically confirmed rosters cannot be reconstructed safely. See [community-reputation.md](community-reputation.md).
- Imports run in one transaction. Certificate generation relies on the unique constraint to resolve races.
