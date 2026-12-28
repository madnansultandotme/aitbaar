# Location-First Features Implementation

## Overview

This document describes the location-aware features added to Aitbaar, including PostGIS spatial queries, location-first onboarding, and public event pages with SEO optimization.

## Database Changes

### Schema Updates (`prisma/schema.prisma`)

#### Event Model Extensions
- `visibility`: "public" | "unlisted" (defaults to "public")
- `city`, `neighborhood`: Text fields for location display
- `latitude`, `longitude`: Coordinates for spatial queries
- `geolocation`: PostGIS `geography(Point, 4326)` field with GIST index

#### User Model Extensions
- `latitude`, `longitude`: User's preferred location
- `city`, `neighborhood`: Location display names
- `locationPrecision`: "exact" | "approximate" | "manual"
- `radiusKm`: Discovery radius (5, 15, 30, 50 km)
- `interests`: String array for event recommendations
- `preferredDays`: Availability preferences

### Migration (`20261229033105_add_location_features`)

The migration:
1. Enables PostGIS extension
2. Adds location fields to Event and User tables
3. Backfills `geolocation` from existing `latitude`/`longitude` values
4. Creates GIST index on `Event.geolocation`
5. Creates composite index on `(visibility, status, date)` for discovery queries

**Non-destructive**: All existing data is preserved, new columns are nullable.

## Features

### 1. Location-First Onboarding (`/onboarding`)

A 3-step flow that collects location and preferences:

#### Step 1: Location Request
- **Browser geolocation** (navigator.geolocation API)
  - Value prop: "See meetups near you right now"
  - Fallback on deny/timeout/error
- **Manual city search** (Nominatim/OpenStreetMap geocoding)
  - Typeahead search with city suggestions
- **IP geolocation** fallback (Vercel edge headers)
- **Default location** (configurable via env vars)

#### Step 2: Live Nearby Preview
- Fetches 6 nearest upcoming public events
- Shows distance badges (e.g., "1.8 km away")
- Displays before asking for interests (early value)

#### Step 3: Needs & Preferences
- **Intent**: Attend / Host / Both
- **Interests**: Technology, Business, Arts, etc. (12 categories)
- **Availability**: Tonight, This Weekend, Next Week, Flexible
- **Travel radius**: 5, 15, 30, 50 km

**Persistence**:
- Authenticated: Saved to `User` model
- Guest: HTTP-only cookie (`user_location_prefs`, 1-year TTL)

### 2. Location-Aware Landing Page (`/page-new.tsx`)

#### Server-Side Rendering (SSR)
- Resolves location from (priority order):
  1. URL search params (`?lat=&lng=&radius=&sort=`)
  2. Authenticated user preferences
  3. Guest cookie
  4. Vercel IP geolocation headers
  5. Default location

#### Location Hero Bar
- City/area display
- "Use my location" button (client-side geolocation)
- Radius dropdown (5, 15, 30, 50 km)
- Sort toggle (Nearest, Soonest, Best Match)

#### Events Grid
- Distance badges on each card
- Neighborhood/venue display
- Registration count (when available)
- Smart empty states:
  - Zero results → suggest expanding radius
  - Fallback to city-wide events

### 3. Public Event Detail Pages (`/e/[slug]`)

#### SEO Optimization
- **OpenGraph** meta tags (title, description, image)
- **Twitter Card** metadata
- **Canonical URL**
- **JSON-LD Event schema** (schema.org)
  - Structured data for Google Events
  - Venue with GeoCoordinates when available
  - Organizer information
  - Ticket offers

#### Features
- Public visibility check (`visibility = 'public'`, status != 'DRAFT')
- Unauthenticated access (login only on RSVP)
- Hero section with key event info
- Speakers, schedule, FAQs (when enabled)
- Registration card with ticket types
- Share functionality
- Organizer profile link (when available)

#### Legacy Redirect
- `/events/[id]/public` → `/e/[slug]` (301 permanent redirect)

## API Endpoints

### `GET /api/events/nearby`

Spatial query for public events within a radius.

**Query params**:
- `lat`, `lng` (required): Center coordinates
- `radius` (optional, default 15): Search radius in km
- `sort` (optional): "nearest" | "soonest" | "best_match"
- `limit` (optional, default 20): Max results

**Response**:
```json
{
  "events": [
    {
      "id": "...",
      "name": "...",
      "slug": "...",
      "date": "2026-01-15T18:00:00Z",
      "location": "...",
      "city": "...",
      "neighborhood": "...",
      "latitude": 24.8607,
      "longitude": 67.0011,
      "distanceKm": 1.8,
      "registrationCount": 42
    }
  ]
}
```

**Implementation**: Uses PostGIS `ST_DWithin` for efficient spatial filtering and `ST_Distance` for distance calculation.

## Helper Libraries

### `lib/events/nearby.ts`
- `findNearbyEvents()`: Spatial query with sort modes
- `findEventsByCity()`: Fuzzy city name search fallback

### `lib/events/sync-location.ts`
- `syncEventGeolocation()`: Updates PostGIS field from lat/lng
- `createEventWithLocation()`, `updateEventWithLocation()`: Helpers that auto-sync

### `lib/geolocation/index.ts`
- `getLocationPrefsFromCookie()`, `setLocationPrefsCookie()`
- `getLocationFromHeaders()`: Extract from Vercel edge headers
- `getDefaultLocation()`: Env-based fallback
- `resolveLocationPreferences()`: Priority cascade for location resolution

### `features/onboarding/geocoding.ts`
- `reverseGeocode()`: Coordinates → city/neighborhood (Nominatim)
- `searchCities()`: City name → coordinates (Nominatim)

**Production note**: Replace Nominatim with a paid service (Google Maps, Mapbox, Here) for reliability and rate limits.

## Environment Variables

Add to `.env`:

```bash
# Default location fallback (when geolocation fails)
# Configure for your primary market
DEFAULT_CITY=Karachi
DEFAULT_LATITUDE=24.8607
DEFAULT_LONGITUDE=67.0011
```

## Usage

### For Event Organizers

When creating/editing events, populate:
- `latitude`, `longitude`: Event venue coordinates
- `city`, `neighborhood`: Display names
- `visibility`: "public" (discoverable) or "unlisted" (direct link only)

The `geolocation` field syncs automatically via:
```ts
import { createEventWithLocation, updateEventWithLocation } from "@/lib/events/sync-location";

const event = await createEventWithLocation({
  name: "Tech Meetup",
  latitude: 24.8607,
  longitude: 67.0011,
  city: "Karachi",
  visibility: "public",
  // ... other fields
});
```

### Spatial Queries

```ts
import { findNearbyEvents } from "@/lib/events/nearby";

const events = await findNearbyEvents({
  latitude: 24.8607,
  longitude: 67.0011,
  radiusKm: 15,
  sort: "nearest",
  interests: ["Technology", "Business"],
  limit: 20,
  includeRegistrationCount: true,
});
```

## Testing

### Local Development
1. Ensure `DATABASE_URL` and `DIRECT_URL` are set (Neon pooled + direct)
2. Run `npx prisma migrate deploy` to apply the location migration
3. Run `npx prisma generate` to regenerate the client
4. Test geolocation in HTTPS context (browser security requirement)

### Seed Data
When seeding events, include coordinates:
```ts
await db.event.create({
  data: {
    // ... other fields
    latitude: 24.8607,
    longitude: 67.0011,
    city: "Karachi",
    neighborhood: "Clifton",
    visibility: "public",
  },
});

// Sync geolocation
await syncEventGeolocation(event.id);
```

## Performance Considerations

### Indexes
- **GIST index** on `Event.geolocation`: Spatial queries are O(log n)
- **Composite index** on `(visibility, status, date)`: Discovery queries hit one index

### Query Optimization
- `ST_DWithin` performs bounding-box filter before exact distance
- Result limit prevents full table scans
- Registration count is a LEFT JOIN aggregation (optional)

### Caching (Future Enhancement)
- Cache nearby events by city/radius pairs (15-minute TTL)
- Invalidate on new event creation or status changes

## Migration Path

### Existing Events
Existing events without coordinates:
1. Add geocoding step to event creation flow
2. Backfill via admin tool or CSV import
3. Events without coordinates are excluded from spatial search (graceful degradation)

### Existing Users
Users without location preferences see:
- Default location (env-configured city)
- Onboarding prompt on next login
- Manual location selector on landing page

## Security & Privacy

### Location Data
- **Exact location**: Only stored with explicit consent
- **Approximate**: Stored as neighborhood or city center
- **Manual**: City name only, coordinates from geocoding

### Guest Cookies
- HTTP-only (no JavaScript access)
- Secure flag in production
- SameSite=lax (CSRF protection)
- 1-year expiry, user-clearable

### Public Events
- Only `visibility = 'public'` and `status != 'DRAFT'` are discoverable
- Unlisted events require direct slug link
- Registration always requires sign-in (rate-limited)

## Future Enhancements

1. **Advanced Filters**: Category tags, date ranges, online/in-person
2. **Interest Matching**: Score events by overlap with user interests
3. **Saved Searches**: Persistent location + filter combos
4. **Notifications**: Email/push when events match criteria
5. **Map View**: Interactive map with event pins (Mapbox/Google Maps)
6. **Proximity Alerts**: "New event 2 km from you"
7. **Multi-City Support**: User follows multiple cities

## Troubleshooting

### PostGIS not enabled
```
ERROR: type "geography" does not exist
```
Solution: Run `CREATE EXTENSION postgis;` manually or re-run migration.

### Geolocation field not syncing
Check that both `latitude` and `longitude` are set, then:
```ts
import { syncEventGeolocation } from "@/lib/events/sync-location";
await syncEventGeolocation(eventId);
```

### No events in spatial search
1. Verify events have `latitude`, `longitude`, `geolocation` populated
2. Check `visibility = 'public'` and `status IN ('PUBLISHED', 'ATTENDANCE_OPEN', 'ONGOING')`
3. Increase search radius

### Nominatim rate limiting
Nominatim enforces 1 req/sec. For production:
1. Switch to Google Maps Geocoding API
2. Or cache results (city → coords lookup table)

## Related Files

### Schema & Migration
- `prisma/schema.prisma`
- `prisma/migrations/20261229033105_add_location_features/migration.sql`

### Core Libraries
- `lib/events/nearby.ts` — Spatial queries
- `lib/events/sync-location.ts` — Geolocation sync helpers
- `lib/geolocation/index.ts` — Location resolution & cookies

### Pages & Components
- `app/page-new.tsx` — Location-aware landing (replace `app/page.tsx` when ready)
- `app/e/[slug]/page.tsx` — Public event detail with SEO
- `app/onboarding/page.tsx` — Location-first onboarding flow
- `features/onboarding/onboarding-flow.tsx` — Onboarding state machine
- `features/onboarding/steps/*.tsx` — Step components
- `features/landing/location-hero.tsx` — Hero bar with location controls
- `features/landing/events-grid.tsx` — Event cards with distance
- `features/events/public-event-page.tsx` — Event detail UI

### API Routes
- `app/api/events/nearby/route.ts` — Spatial search endpoint

## Deployment Checklist

- [ ] Run migration on production: `npx prisma migrate deploy`
- [ ] Regenerate Prisma client: `npx prisma generate`
- [ ] Set `DEFAULT_CITY`, `DEFAULT_LATITUDE`, `DEFAULT_LONGITUDE` env vars
- [ ] Replace Nominatim with paid geocoding service (optional)
- [ ] Test HTTPS geolocation (required by browsers)
- [ ] Verify PostGIS extension is enabled on production database
- [ ] Backfill `geolocation` for existing events with coordinates
- [ ] Update `app/page.tsx` → `app/page-new.tsx` (or rename when ready)
- [ ] Test public event pages for SEO (use Google Rich Results Test)
- [ ] Monitor spatial query performance (add indexes if needed)
