# CampusOrbit offline PWA: design

Approved by the project owner on 2026-12-22.

## Purpose

Show UP Mindanao students where ikot jeeps were last seen, on phones with weak or no signal. Pilot: one ikot route, 8 stops, up to 5 vehicles, about 30 students, 4 weeks. Everything must run on free plans.

## Decisions

| Area | Decision |
|---|---|
| App | Installable website: React, Vite, Tailwind, Dexie (phone storage), TanStack Query |
| Server | One Cloudflare Worker (Hono, TypeScript) serving the site and `/api`, with a D1 database |
| Offline | Opens without signal, shows the last download with its age, sends saved reports later |
| Needs signal | New sightings, first sign-in, leaderboard, confirming, admin |
| Late reports | Keep the time they were seen; never replace a newer sighting; refused after 24 hours |
| Old sightings | Marked old after 30 minutes |
| Sign-in | Google, `@up.edu.ph` only, checked on the server; 180-day session; viewing needs no account |
| Cooldown | One per student, 5 minutes, measured by when the vehicle was seen |
| Points | 10 per report, at most 100 per Manila day; level = floor(points / 100) + 1 |
| False reports | "I see it too" confirmations; admins hide reports and suspend accounts. Hidden reports lose their points |
| Admins | Listed in the `ADMIN_EMAILS` setting |
| Usual times | Removed on 2026-12-29. The Stops page shows the sightings themselves instead |
| Wording | Plain English for actions. Branding will be redone later |
| Not included | SMS, tricycles (kept but switched off), live tracking |
| Later | ESP32 trackers: `sightings.source = 'device'` with coordinates; stops have coordinates |

## Rules that are easy to get wrong

- **Phone clocks can be wrong.** The phone sends `seenAt` and `sentAt`, both from its own clock. The server uses `receivedAt - (sentAt - seenAt)`.
- **Slow uploads shift that time** by up to the 20-second timeout, so the server allows 270 seconds between reports while the phone enforces 300. Otherwise two valid saved reports could be refused.
- **Sending twice is safe.** The phone creates the report's id, and the server answers a repeat with the original result.
- **The cooldown check and the insert are one SQL statement**, so two requests at once cannot both pass.
- **Points are always summed from sightings**, never stored as a total, so they cannot drift.
- **Shared phones:** a saved report belongs to the student who made it and is only sent while they are signed in.
- **Privacy:** public responses never contain names, emails or user ids. The leaderboard needs sign-in and shows first name and last initial.

## API

All paths start with `/api`. Errors are `{ "error": { "code", "message" } }`. Times are milliseconds since 1970.

| Route | Who | Success body |
|---|---|---|
| `GET /config` | anyone | `{ googleClientId, devLogin }` |
| `POST /auth/google` `{ credential }` | anyone | `{ ok: true }` + cookie |
| `POST /auth/dev` `{ email }` | local only | `{ ok: true }` + cookie |
| `POST /auth/sign-out` | anyone | `{ ok: true }` |
| `GET /transit` | anyone | `{ serverTime, stops: [{ id, name, description, lat, lng, sightings: [{ id, plateNumber, bodyNumber, note, seenAt, confirmations }], hasMore }], vehicles: [{ id, plateNumber, bodyNumber, type, sightings: [{ id, stopId, lat, lng, note, seenAt, confirmations }] }] }` |
| `GET /stops/:id/sightings?before=<sighting id>` | anyone | `{ sightings: [{ id, plateNumber, bodyNumber, note, seenAt, confirmations }], nextBefore }` |
| `POST /sightings` `{ id, vehicleId, stopId, note, seenAt, sentAt }` | student | 201 (200 for a repeat) `{ id, seenAt, points }` |
| `POST /sightings/:id/confirm` | student | `{ confirmations }` |
| `GET /me` | anyone | `{ user: null }` or `{ user: { id, name, email, isAdmin }, points, level, pointsToNextLevel, reportCount, recent: [{ id, plateNumber, stopName, seenAt, points, hidden }] }` |
| `GET /leaderboard` | student | `{ leaders: [{ rank, name, points, isYou }] }` (top 10) |
| `GET /admin/vehicles` | admin | `{ vehicles: [{ id, plateNumber, bodyNumber, type, isActive }] }` |
| `POST /admin/vehicles`, `PATCH /admin/vehicles/:id` | admin | 201 / 200 the vehicle |
| `GET /admin/stops` | admin | `{ stops: [{ id, name, description, lat, lng, sortOrder, isActive }] }` |
| `POST /admin/stops`, `PATCH /admin/stops/:id` | admin | 201 / 200 the stop |
| `GET /admin/sightings?before=<seenAt>` | admin | `{ sightings: [{ id, plateNumber, stopName, note, seenAt, receivedAt, hidden, confirmations, userId, userName, userEmail }], nextBefore }` |
| `PATCH /admin/sightings/:id` `{ hidden }` | admin | `{ ok: true }` |
| `GET /admin/users?search=` | admin | `{ users: [{ id, name, email, isAdmin, suspended, reportCount }] }` |
| `PATCH /admin/users/:id` `{ suspended }` | admin | `{ ok: true }` |

There is no delete for vehicles or stops: switching them off keeps history intact.
