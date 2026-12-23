# Security

See `security-audit/` for the full audit, findings and their fix status.

| Area | Control |
| --- | --- |
| Eligibility | Decided only by `checkCertificateEligibility` on the server. A suspended organizer's events issue no new certificates |
| Authorization | Checked in every service, action and route handler; hidden UI is never relied on. Organizers only reach their own events (others get 404). Platform-admin services re-check the role on every call, including `listAuditLogs` |
| Tenant isolation | `Participant` is only the identity behind an email. Name, phone, organization and role are stored on each `Registration`, so an organizer only ever sees what was given for their own event. Certificates freeze the printed name (`participantName`) at issue time |
| Public pages | `/o/{slug}` and `/o/{slug}/{event}` read through explicit field lists, so the check-in token, emails, phone numbers and internal IDs cannot appear. Drafts and suspended organizers return 404. Website links accept only `http(s)` |
| Tokens | Attendance tokens use `crypto.randomBytes` with unbiased base62 and resolve only under the event's current check-in mode. OTP codes use `crypto.randomInt`. Certificate IDs end in a random 6-character check part, so they cannot be listed by counting |
| Check-in | Optional live code per event: the check-in screen's QR carries a code that changes every minute and is accepted for a few minutes, so photos and forwarded links stop working. Every self check-in is audited with its IP |
| Staff accounts | Email verification required in production. Password reset signs out every session. Failed sign-ins are limited per email across all IPs. TOTP two-factor available to organizers and required for the platform admin (the admin area and every staff action refuse an admin without it) |
| OTP and sessions | Codes and session tokens are stored hashed with the server secret. Single use, expiry, attempt cap, timing-safe compare. Up to three codes stay valid, so someone requesting codes for another person does not void theirs. The lookup and email run after the response (`after()`), so known and unknown emails take the same time |
| Registration form | Nothing is added to a guest list until the guest uses the link emailed to them, so nobody can register an address they do not control. The form answers the same way for new, registered and declined addresses, and the email runs after the response. Only `GOING` guests can check in or get certificates. A hidden honeypot field drops bot submissions. Seat-changing writes lock the event row. See [registration.md](registration.md) |
| Rate limiting | PostgreSQL fixed windows (`Throttle`): attendance, OTP request and verify, certificate generation, public verification, registration request and confirmation, guest cancelling, failed staff sign-ins. Per-email limits that could be used to lock someone out drop requests silently instead of refusing. Better Auth limits its own endpoints (database storage) |
| Input | Zod and explicit validation at every boundary. Parameterised queries via Prisma (raw SQL uses tagged templates) |
| Uploads | Extension, declared MIME, magic bytes, size and dimensions checked. Images are only embedded, never executed. Template images are served only to the template's owner (and the admin), with `nosniff` |
| Privacy | Public verification returns participant name, event, type, date, certificate ID and the issuing organizer. Never email, phone or internal IDs |
| Audit | `AuditLog` is append-only in the database: a trigger rejects `UPDATE`, `DELETE` and `TRUNCATE` (except the `ON DELETE SET NULL` when a user is deleted, and test cleanup that sets `aitbaar.audit_maintenance`). Staff sign-in, failed sign-in, sign-out, password reset and two-factor changes, portal sign-in and self check-in are logged |
| Headers | Nonce-based CSP from `src/proxy.ts` on every page (no inline scripts without the per-request nonce), a script-free CSP on API responses, HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy |
| CSRF | Three layers. Session cookies are `httpOnly` and `SameSite=Lax`. Server Actions enforce Next.js same-origin checks. Better Auth's origin and CSRF checks are enabled explicitly (`disableOriginCheck: false`, `disableCSRFCheck: false`) because its default turns them off when `NODE_ENV=test`. Every cookie-authenticated mutating route handler calls `assertSameOrigin` (`src/lib/security/csrf.ts`) |
| CSV | Size and row caps, formula injection neutralised in every exported cell including email |
| Housekeeping | `/api/cron/cleanup` (daily Upstash QStash schedule, QStash signature verified) removes stale limiter rows, expired codes and sessions, and unused registration links daily |

Known limits:

- Styles still allow `'unsafe-inline'` (React style attributes need it). Scripts do not.
- Per-IP limits trust `x-vercel-forwarded-for` / `x-forwarded-for`, which Vercel sets. Behind any other proxy, make sure that proxy overwrites the header.
- Without the live code, anyone with a check-in link can check in a registered email. Check-in also says whether an email is registered for that event, so a guest who mistypes knows to try again.
- Certificates issued before the check part existed keep their short IDs and stay verifiable by ID alone.
