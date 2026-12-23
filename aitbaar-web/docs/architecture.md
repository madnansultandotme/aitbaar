# Architecture

```
src/
├── app/                 Routes only: pages, route handlers, proxy (thin)
├── components/          Shared UI
├── features/            UI + server actions per feature (events, attendance, certificates, templates, auth)
├── server/
│   ├── services/        Business rules (the only place rules live)
│   └── repositories/    Reusable queries
├── lib/
│   ├── auth/            Better Auth, authorization (access.ts is framework-free)
│   ├── db/              Prisma client (Neon via @prisma/adapter-pg)
│   ├── storage/         StorageProvider + S3/R2 implementation
│   ├── certificates/    Template config schema, auto-fit, PDF renderer, ID format, fonts
│   ├── security/        Tokens, database-backed rate limiter
│   ├── validation/      Email, CSV, event, image validation
│   └── qr/              QR generation and public URLs
└── generated/prisma/    Prisma client (gitignored, created by `prisma generate`)
```

Rules:

- Pages and actions call services. Services call Prisma. Pages never contain business rules.
- Every service that mutates takes an `Actor` and checks access itself (`assertEventAccess`, `assertAdmin`).
- Server Actions are used for UI mutations. Route handlers expose the same services as an API.
- No state lives in process memory (rate limits, OTP and sessions are in PostgreSQL), so it runs on serverless.

## Request flow for the defining path

1. Admin imports participants → `importParticipants` (re-validates CSV, one transaction).
2. Participant checks in → `markAttendance` (token → day → open → email → registered for this event → unique insert per day).
3. Participant verifies by emailed OTP → short-lived cookie session.
4. `generateCertificate` → `checkCertificateEligibility` → render PDF → upload → insert (unique constraint decides races).
5. Anyone opens `/verify/{id}` → `verifyCertificate` returns only public fields.
