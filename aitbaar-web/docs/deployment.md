# Deployment (Vercel, Neon, Cloudflare R2)

## 1. Neon

Create a project. Copy both connection strings: the **pooled** one (host contains `-pooler`) for `DATABASE_URL`,
and the direct one for `DIRECT_DATABASE_URL`. `pg` does not support `channel_binding`; remove that parameter.

## 2. Object storage

### Option A: Neon Object Storage

Declare the bucket in `neon.ts` (`buckets: { uploads: { access: "private" } }`), then run `neon deploy`. It creates
the bucket on the linked branch and writes `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` and
`AWS_REGION`. The app uses these automatically with the bucket `uploads` (set `STORAGE_BUCKET` to change it). Add the
same four variables to Vercel for production. Storage credentials are branch-scoped.

### Option B: Cloudflare R2

1. Create a bucket. Create an API token with Object Read & Write for that bucket.
2. `STORAGE_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com`, `STORAGE_REGION=auto`,
   plus access key, secret key and bucket name.
3. Keep the bucket private. Template images are served through `/api/files/*` and certificate PDFs only through the
   authorised `/api/certificates/{id}/file` route. Set `STORAGE_PUBLIC_URL` only if you deliberately expose template
   images from a public domain.

Object layout: `certificate-templates/{id}.{ext}` and `certificates/{eventId}/{certificateId}.pdf`.

## 3. Vercel

1. Import the repository. Build command: `npm run build` (runs `prisma generate`).
2. Add the environment variables from `.env.example`. Set `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` to the
   production URL. Use a fresh `BETTER_AUTH_SECRET`.
3. Run migrations against production once per release: `DIRECT_DATABASE_URL=… npm run db:deploy`.
4. Create the first admin: `ADMIN_EMAIL=… ADMIN_NAME=… ADMIN_PASSWORD=… npm run admin:create`.
5. Organizer sign-up is open by default; set `ALLOW_REGISTRATION=false` to close it. Configure SMTP (`EMAIL_SERVER_*`); in
   production a missing SMTP host makes OTP and password reset fail instead of silently logging codes.

## Production checklist

- HTTPS only (HSTS is set). `Secure` cookies are on when `NODE_ENV=production`.
- Uploads are limited to 4 MB, below Vercel's request body limit.
- Fonts are traced into the serverless bundle (`outputFileTracingIncludes` in `next.config.ts`).
- Housekeeping: stale `Throttle` and expired `ParticipantAccess` rows can be purged periodically
  by `/api/cron/cleanup`. Create an Upstash QStash schedule (for example `30 3 * * *`) that POSTs to
  `https://<your-domain>/api/cron/cleanup`, and set `QSTASH_URL`, `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY` and
  `QSTASH_NEXT_SIGNING_KEY` in Vercel (all four are on the QStash page of the Upstash Console).
