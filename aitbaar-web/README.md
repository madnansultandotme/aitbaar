# Aitbaar

**Participation you can trust.** A Zeppelin Labs product.

Aitbaar manages event participation end to end:

```
REGISTRATION → ATTENDANCE → ELIGIBILITY → CERTIFICATE → VERIFICATION
```

Registration is not attendance. A participant is eligible for a certificate only when they are registered for the
event **and** have a `PRESENT` attendance record. Participants generate their own certificates; there is no admin
bulk generation. Every certificate has a public verification page.

Guests can register themselves from the public event page, Luma-style: ticket types with their own capacity, sales
window and approval setting, custom questions, an optional waitlist, and a guest list where the organizer approves or
declines. CSV import still works. Only confirmed (Going) guests can check in and get certificates. Paid tickets and
group registration are designed but not built (`docs/future/`).

Events can run over several days. Attendance is recorded per day, and the organizer chooses whether to issue a
certificate for each day, a completion certificate for people who attended every day (or a minimum number of days),
or both. Check-in uses one link for the whole event or one link per day, as the organizer chooses.

Stack: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Prisma 7 + Neon PostgreSQL,
Better Auth, Zod, S3-compatible storage (Cloudflare R2 or Neon Object Storage), pdf-lib.

The repository also contains an Android companion app built with Kotlin, Jetpack Compose, Room,
ZXing and a local demo database. It is separate from the Next.js deployment and does not sync with
Neon or the web server.

## Local setup

```bash
npm install
cp .env.example .env        # fill in the values below
npm run db:deploy           # apply migrations (uses DIRECT_DATABASE_URL)
ADMIN_EMAIL=you@example.com ADMIN_NAME="You" ADMIN_PASSWORD='a-long-password' npm run admin:create
npm run dev
```

Optional development data (refuses to run in production): `npm run db:seed`.

Set `SEED_PASSWORD` before seeding to choose a known development password; otherwise the seed
prints a randomly generated one once.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon **pooled** connection (runtime) |
| `DIRECT_DATABASE_URL` | Neon **direct** connection (migrations) |
| `BETTER_AUTH_SECRET` | 32+ random bytes. `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL` | Public base URL of the app |
| `STORAGE_ENDPOINT`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY`, `STORAGE_BUCKET`, `STORAGE_REGION` | S3-compatible storage |
| `STORAGE_PUBLIC_URL` | Optional public bucket URL. If unset, template images are served through `/api/files/*` |
| `EMAIL_SERVER_*`, `EMAIL_FROM` | SMTP for OTP codes and password reset. In development without SMTP, emails are logged to the server console |
| `ALLOW_REGISTRATION` | Organizer (HOST) sign-up at `/auth/register`. Open by default; set to `false` to close it |
| `REQUIRE_EMAIL_VERIFICATION` | Organizers must confirm their email before signing in. On by default in production (set `false` to switch off); off elsewhere unless `true` |
| `QSTASH_URL`, `QSTASH_TOKEN` | Upstash QStash API endpoint and token (from the QStash page of the Upstash Console), for creating and managing the cleanup schedule |
| `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY` | Upstash QStash signing keys. A daily QStash schedule POSTs to `/api/cron/cleanup` (cleanup of limiter rows, expired codes and unused registration links); the route accepts only requests with a valid QStash signature and refuses to run without the keys |
| `SEED_PASSWORD` | Optional known password for users created by `npm run db:seed` |

Secrets are never exposed through `NEXT_PUBLIC_*`.

### Android companion app

The Android app lives in `../aitbaar-android/` and uses JDK 21 and the Android SDK. Open that folder in
Android Studio (AGP 9.1) or build it from the command line there:

```bash
./gradlew assembleDebug
```

On first launch, the app creates and seeds a local Room database with a demo event, participants,
templates and certificates. It includes demo organizer and platform-admin accounts:

- Organizer: `host@aitbaar.test`
- Platform admin: `admin@aitbaar.test`
- Password: `password123`

The app is a local/offline demo; certificate rendering and PDF sharing, check-in, public event
views, registration, verification and workspace flows run against Room rather than the Next.js API.

### Organizer offline-sync API

Authenticated organizer and platform-admin sessions can download and update event attendance:

- `GET /api/events/{eventId}/roster`
- `GET /api/events/{eventId}/sync/roster`
- `POST /api/events/{eventId}/attendance/batch`
- `POST /api/events/{eventId}/sync/attendance`

`POST` accepts a JSON `mutations` array (also accepted as `records` or `changes`) with at most 200 records:

```json
{
  "mutations": [
    {
      "clientMutationId": "device-1-20261223T073931Z",
      "dayId": "day_cuid",
      "participantId": "participant_cuid",
      "present": true,
      "recordedAt": "2026-12-23T07:39:31.192Z"
    }
  ]
}
```

The response returns `results` and `outcomes`, each containing `applied`, `already_present`, `skipped`, or
`rejected` per mutation. Mutation IDs are durable and event-scoped, so retries are idempotent and the original
`checkedInAt` value is preserved. Requests require an allowed same origin and an organizer session with access
to the event; suspended organizers and unauthorized users cannot use the endpoints.

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` / `lint` | Static checks |
| `npm test` | Unit tests (validation, CSV, state transitions, auto-fit, PDF rendering, CSRF) and integration tests (acceptance scenario, auth over HTTP, organizer/admin boundaries, admin queries). Integration tests run against the database in `DATABASE_URL`, create only uniquely named records, and delete them afterwards, so point `DATABASE_URL` at a development branch rather than production data. There are no browser (E2E) tests yet |
| `npm run db:deploy` / `db:migrate` | Apply / create migrations |
| `npm run admin:create` | Create or update the first admin from env vars |

## Areas

- **Organizers** sign up at `/auth/register` and run everything from `/organizer`. Each organizer gets a public page at `/o/{slug}` and each published event gets one at `/o/{slug}/{event}`.
- **The platform admin** (created with `npm run admin:create`) oversees the platform from `/admin`: organizers, all events, all certificates and audit logs, and can suspend organizers.
- **Participants** need no account: they register on the event page (or are imported by the organizer), check in with the event's link or QR code, and generate certificates at `/certificates`.

## Documentation

- [Organizers, public pages and platform administration](docs/organizers-and-public-pages.md)
- [Architecture](docs/architecture.md)
- [Database](docs/database.md)
- [Authentication](docs/authentication.md)
- [Registration](docs/registration.md)
- [Attendance](docs/attendance.md)
- [Certificate generation](docs/certificate-generation.md)
- [Deployment](docs/deployment.md)
- [Security](docs/security.md)
- Future designs (not built): [Paid tickets](docs/future/payments.md), [Group registration](docs/future/group-registration.md)
