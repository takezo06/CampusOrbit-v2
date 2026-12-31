# Tech stack

One Cloudflare Worker serves both the website and its API, so there is one thing to deploy and no cross-site setup.

```mermaid
flowchart TD
  P[Pages] --> D[Phone storage]
  D --> P
  D <--> W[Worker API]
  W <--> B[D1 database]
```

| Part | Tools |
|---|---|
| Website (`FRONTEND/`) | React 19, Vite 8, Tailwind 3, Dexie, TanStack Query, Motion (`mini` only), vite-plugin-pwa |
| `pages.dev` address (`PAGES/`) | A Cloudflare Pages project that passes requests to the Worker |
| Shared rules (`SHARED/`) | TypeScript constants |
| API (`API/`) | Hono 5, TypeScript, Zod, jose, on Cloudflare Workers |
| Database | Cloudflare D1 (SQLite) |
| Tests | Vitest. API tests run in Cloudflare's own runtime with a real local D1 |

## Where things are

The website and the API are separate packages. `SHARED/rules.ts` holds the rules both must follow, and both import it.

`FRONTEND/src/` has one folder per feature: `transit` (sightings on screen), `reports` (making and sending them), `rewards` (points, ranks and badges), `drivers` (who drives each jeep, and their ratings), `tour`, `account` and `admin`. `app` is the frame around every page, `pages` holds pages that only combine features, `ui` holds general components, `styles` holds one style file per area, and `lib` holds helpers. Features may use `ui` and `lib`, never the other way round. Tests sit next to what they test.

| To change | Look in |
|---|---|
| Cooldown, when a sighting counts as old, note length, email domain | `SHARED/rules.ts` |
| Points, their daily limits, levels, rank names, and what each badge needs | `SHARED/rules.ts` |
| How points and badges are counted | `API/src/points.ts` and `API/src/routes/me.ts`. The phone's own count is in `FRONTEND/src/rewards/totals.js` and must match |
| Names of badges | `FRONTEND/src/rewards/badges.js` |
| Oldest accepted report | `API/src/rules.ts` |
| Sending saved reports | `FRONTEND/src/reports/outbox.js` |
| A field of a vehicle or stop | `API/src/routes/admin/vehicles.ts` or `stops.ts`, `FRONTEND/src/admin/AdminVehicles.jsx` or `AdminStops.jsx`, and a migration. For students to see it, also `API/src/routes/transit.ts` |
| The lowest and highest fare | `SHARED/rules.ts`, and a migration, because the database checks them too |
| How fares are stored, and what a pair of stops costs | `API/src/fares.ts` and `FRONTEND/src/fares/fares.js` |
| Driver tags, and the longest nickname and comment | `SHARED/rules.ts` |
| How averages are counted | `API/src/drivers.ts` |
| How driver photos are shrunk | `FRONTEND/src/admin/shrinkPhoto.js` |
| The drawing for drivers without a photo | `FRONTEND/src/drivers/DriverPhoto.jsx` |
| Sign-in checks | `API/src/google.ts`, `API/src/accounts.ts`, `API/src/routes/auth.ts` |
| Sessions, admin access, blocking other websites | `API/src/session.ts` |
| Database tables | `API/migrations/`. Add a new file; never edit one that is already deployed |
| How many sightings a stop shows, and how many Show more loads | `API/src/rules.ts` |
| Nightly job | `API/src/nightly.ts` |
| Colours | `FRONTEND/src/index.css`. The maroon is also in `FRONTEND/index.html` and `FRONTEND/vite.config.js` |
| Font and names of colours | `FRONTEND/tailwind.config.js` |
| Links in the header, tab bar and footer | `FRONTEND/src/app/useSiteLinks.js` |
| Team names, roles, bios and links | `FRONTEND/src/pages/team.js` |
| Buttons, cards and form fields | `FRONTEND/src/styles/shared.css` |
| Website security policy | `FRONTEND/public/_headers` |

The API routes and their data are listed in the [design](superpowers/specs/2026-12-22-offline-pwa-design.md#api). Points, ranks and badges changed three of them, as listed in the [newer design](superpowers/specs/2026-12-29-immersive-motion-design.md#agreement-between-api-and-website). Drivers have [their own](superpowers/specs/2026-12-31-driver-profiles-design.md#agreement-between-api-and-website), and so do [fares](superpowers/specs/2026-12-31-fares-design.md#api-and-data).

## How offline works

- **The service worker** (`FRONTEND/src/sw.js`) keeps a copy of the app on the phone, so it opens without signal.
- **Pages read from phone storage only**, through `useTransit`, `useAccount` and `useOutbox`. The exceptions are pages that need signal anyway, such as admin, the older sightings that **Show more** loads on the Stops page, and the reviews on a driver's page. When there is signal, the hooks download fresh data every 30 seconds into that storage, and the pages update.
- **Reports go into an outbox** on the phone. A new one is kept back for 8 seconds so it can be undone. Then they are sent when that time is over, when the app opens, when signal returns, when the app comes back on screen, and every 30 seconds while open. Android browsers can also send in the background.
- A failed connection leaves the report waiting. If the server refuses it, the student sees why.

## Details that prevent bugs

- **Wrong phone clocks:** the phone sends when it saw the jeep and when it is sending, both by its own clock. The server uses only the difference between them.
- **Sending twice:** the phone creates the report's id, so a repeat returns the first result.
- **Cooldown:** the check and the insert are one SQL statement, so simultaneous requests cannot both pass. The phone waits 300 seconds and the server requires 270, because a slow upload can shift a report's time.
- **Late reports:** the phone says how old a report is, so the server accepts only 10 late ones per student in 24 hours. The limits are at the top of `API/src/rules.ts`.
- **Points** are always added up from the sightings and confirmations, never stored as a total. Each confirmation keeps what it paid (`API/migrations/0004_rewards.sql`).
- **Averages** are stored with the driver, unlike points, because every open app asks for them twice a minute. They are worked out again from the ratings with every change.
- **Points at the tap:** the phone adds what is waiting to the saved account. What the server has accepted is kept as an award on the phone until a newer account includes it, so the total does not dip.
- **Motion:** use `play` in `FRONTEND/src/ui/motion.js`, which respects reduced motion. Import only from `motion/mini`, because the full library is about ten times larger.
- **Arriving:** the direct children of `.orbit-enter` rise into place when a page opens (`Page` has it already). Add `.orbit-still` to a child that moves by itself.
- **Loading:** hold the place of what is coming with `FRONTEND/src/ui/Reveal.jsx` and shapes from `Skeleton.jsx`. When the content is ready, the skeleton slides away and the content rises into its place. The main pages show theirs for at least 0.6 seconds the first time each is opened. Otherwise it stays invisible for the first 150 ms, so what is already on the phone shows without a flash.

## Security

- Google's sign-in token is verified on the server: signature, app, expiry, verified email and the `up.edu.ph` domain.
- The session is in a cookie that page scripts cannot read, lasts 180 days, and is stored only as a hash.
- An account belongs to a Google id, not to an address. If the university gives an address to someone new, they get a new account, and the previous owner is signed out.
- Writes from other websites are refused.
- Public responses never include names, emails or user ids of students. Reviews carry only their month, because an exact time could tell a driver which passenger wrote one. That does not hide everything: reviews appear at once, so a driver who keeps looking can see when a new one arrives.
- Driver photos are redrawn on the admin's device, which drops the place and time a camera writes into them. The server accepts only real WebP and JPEG files.
- Development sign-in needs both `DEV_LOGIN=true` and a `localhost` address.

## Free plan limits

Cloudflare's free plan allowed 100,000 Worker requests, 5 million database rows read and 100,000 rows written per day when checked on 22 December 2026. An open app makes about 120 requests an hour, so 30 students with the app open for an hour each use about 3,600.

## Adding ESP32 trackers later

`sightings` already accepts `source = 'device'` with coordinates and no student, and stops have coordinates. Still needed: a sign-in method for devices, a route for them to post to, rules for how often to store positions, and showing positions that are between stops.
