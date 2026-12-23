# Aitbaar Android

Native Kotlin + Jetpack Compose Android companion app for **Aitbaar by Zeppelin Labs** (`https://aitbaar.zebuilderspakistan.tech/`).

## Features

- Live organizer sign-in and account creation connected to `https://aitbaar.zebuilderspakistan.tech/` (no server secrets required in the app)
- Download confirmed event rosters (`GET /api/events/{eventId}/sync/roster`) into local Room storage for offline door check-in
- Fast searchable guest list with one-tap Present/Absent toggles and haptic feedback
- Offline CameraX + ZXing QR badge scanner (works with zero internet connectivity)
- Durable pending upload queue that automatically uploads queued check-ins via `POST /api/events/{eventId}/attendance/batch` when online, plus manual **Upload Now** and retry controls
- Scannable check-in QR display for live events and live certificate verification (`GET /api/verify/{certificateId}`)

## Opening in Android Studio

1. Open the `aitbaar-android/` folder directly in Android Studio.
2. Let Gradle sync with JDK 21 (Android Gradle Plugin 9.1.1, Kotlin 2.4.21).
3. Run on a device or emulator (minimum Android 8.0 / API 26).

> **Note:** `aitbaar-android/app/src/` is the single source of truth for all Android code, resources, and the manifest. The root Gradle config points directly here for cloud builds and preview, so there is no duplicate source copy. Make sure the updated Next.js backend (including `/api/events/[eventId]/sync/roster` and `/api/events/[eventId]/attendance/batch` and its Prisma migration) is deployed to `https://aitbaar.zebuilderspakistan.tech/` so offline roster sync and batch uploads work end-to-end.
