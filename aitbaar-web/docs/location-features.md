# Location data and onboarding

Location preferences are collected during onboarding and are used for the nearby-event preview shown there. Public event discovery on the homepage is not location-dependent.

## Onboarding

The existing onboarding flow is preserved:

- Users can share browser location or search for a city manually.
- The nearby preview requests public events through `GET /api/events/nearby`.
- Interests, preferred days, discovery radius, and onboarding intent are saved with the user.
- Location preferences are also persisted in the `user_location_prefs` cookie.

The API route and spatial query helper remain because onboarding uses them.

## Public homepage

The homepage lists public events that are published or currently active. It does not request browser location, resolve IP location, read location cookies, or filter events by radius or coordinates. Coordinates are not required for an event to appear in the public list. An event's text location is displayed when it has one.

New events remain private to the public listing until they are published and marked public.

## Event venue data

Event `location`, `city`, and optional coordinate fields remain in the database. They describe a venue and may be used in public event structured data; they are not required for homepage discovery. No location columns or saved onboarding preferences were removed.
