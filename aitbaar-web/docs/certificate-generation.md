# Certificate generation

## Templates

Upload PNG or JPG (checked by extension, declared MIME, magic bytes, size ≤ 4 MB, 600–6000 px per side).
The visual editor stores geometry in pixels of the **original** image, never viewport pixels.

`configuration` (validated by Zod, `src/lib/certificates/template-config.ts`):

```json
{
  "version": 1,
  "fields": [
    { "id": "participantName", "type": "participantName",
      "x": 420, "y": 620, "width": 900, "height": 140,
      "fontFamily": "Montserrat", "fontSize": 52, "fontWeight": 700, "fontStyle": "normal",
      "color": "#000000", "letterSpacing": 0,
      "horizontalAlign": "center", "verticalAlign": "center",
      "autoFit": true, "minFontSize": 24, "maxFontSize": 72 }
  ],
  "qr": { "enabled": true, "x": 1700, "y": 1100, "size": 160 }
}
```

Field types: `participantName`, `eventName`, `eventDate`, `certificateId`, `organization`, `dayLabel` (for example
"Day 2 of 3") and `attendanceSummary` (for example "Attended 3 of 3 days"). Adding a type means
adding it to `FIELD_TYPES` and supplying its value in `generateCertificate`.

Auto-fit (`fit.ts`) is shared by the editor preview and the PDF renderer: start at the configured size clamped to
`[min, max]` and shrink until the text fits the box, never below the minimum.

## Eligibility

An event can offer two kinds of certificate. The organizer chooses either or both, and configures them
separately.

| Kind | Settings | Type | Eligible when |
| --- | --- | --- | --- |
| Day certificate (one per day) | `certificateEnabled`, `certificateTemplateId` | `PARTICIPATION`, `dayId` set | Registered AND `PRESENT` on that day. All days share one template |
| Completion certificate | `completionEnabled`, `completionTemplateId`, `completionMinDays` | `COMPLETION`, `dayId` null | Registered AND attended at least the required number of days |

`certificateEnabled` and `certificateTemplateId` kept their original names so the migration stayed safe. They now
mean the day certificate settings.

Completion rule: `completionMinDays = null` means every day. Otherwise the value must be between 2 and the total
number of days. With the default rule the completion certificate is available right after the last required day.
With a lower minimum it is available only after the organizer marks the event `COMPLETED`, because attendance can
still change until then. The completion certificate stores `daysAttended` and `totalDays` as a snapshot.

`checkCertificateEligibility({ participantId, eventId, kind?, dayId? })` checks the participant, the
registration, the attendance and the kind's settings (enabled and a template set). The pure rules are in
`src/lib/certificates/completion.ts`.

## Generation (`generateCertificate`)

1. Participant comes from the verified session. Eligibility is re-checked on the server.
2. If a certificate exists for `(eventId, participantId, certificateType, scope)`, return it (even if revoked).
   `scope` is the day id for a day certificate and `"EVENT"` for a completion certificate. It is a non-null
   string because Postgres treats NULLs as distinct in a unique index.
3. Allocate an ID from an atomic counter: `CERT-{CODE}-{YEAR}-{000001}`.
4. Render the PDF with pdf-lib and bundled fonts (`src/assets/fonts`, Inter, Montserrat, Poppins, Roboto in 400 and 700).
5. Upload to `certificates/{eventId}/{certificateId}.pdf`, then insert in a transaction with an audit entry.
6. On a unique-constraint race the loser deletes its file and returns the winner's certificate.

Fonts have Regular and Bold only; other weights map to the nearest. Characters outside the bundled Latin set are
dropped from the rendered name rather than failing generation.

## Verification and revocation

`/verify/{certificateId}` shows participant name, event, type, issue date and ID only. Day certificates also show
the day number, label and date. Completion certificates show days attended out of total days. Revoked certificates stay in
the database, show "Certificate Revoked", and can no longer be downloaded. The QR code on each certificate links to
this page.
