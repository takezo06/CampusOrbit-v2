# CampusOrbit Offline PWA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the broken Laravel app with a free-to-run, offline-capable web app for the ikot pilot.

**Architecture:** One Cloudflare Worker serves the built React app and a JSON API backed by D1. The app always reads from phone storage (Dexie) and refreshes it when there is signal. Reports are saved on the phone first, then sent.

**Tech Stack:** Hono 5, TypeScript 7, Zod 4, jose 6, D1, Vitest 5; React 19 (JSX), Vite 8, Tailwind 3, Dexie 4, TanStack Query 5, vite-plugin-pwa 2.

**Spec:** `docs/superpowers/specs/2026-12-22-offline-pwa-design.md`. Its API table is the contract between the two halves.

## Global Constraints

- Edit only the files listed under your task. Other agents are working in the same folder.
- Do not run any git command that writes. Do not install packages. Do not edit config files, migrations or shared files unless listed.
- API: import errors and helpers from `src/http.ts` and `src/session.ts`. Throw `ApiError`; never build error responses by hand. Only use codes in `ErrorCode`.
- API: bind every value in SQL with `?`. Never put request data in an SQL string.
- API: 10 ms CPU limit per request. No password hashing, no loading whole tables to filter in JavaScript.
- API JSON uses camelCase, and booleans are `true`/`false`, not 0/1.
- Frontend: read data only through `src/hooks/*` or, for admin, login and leaderboard, TanStack Query with `api()` from `@/lib/api`. Never call `fetch` directly.
- Frontend: icons come from `react-icons/fa6` (example: `import { FaUser } from 'react-icons/fa6'`), with `aria-hidden="true"` when decorative. Nothing may load from another website except Google sign-in on the login page.
- Frontend: design for a 360 px wide phone first, then `md:` and `lg:`. No sideways page scrolling.
- Frontend: real `<button>`, `<a>`, `<label>`, `<select>`. Touch targets at least 44 px high. Visible keyboard focus. No `select-none`, `alert()` or `confirm()`.
- Wording: plain English. Say "report", "sighting", "vehicle", "stop", "points". Never "transmission", "ping", "XP", "Command Center", "registry", "unit".
- Colours: maroon `#840000` (dark `#4e0000`), green `#003a00`, muted text `#5f5c5c` (the old `#757373` is too faint on grey), border `#dbdbdb`.
- Comments explain why, not what. No commented-out code.

## Review Focus

1. A vehicle nobody has reported yet: show "No sightings yet", not a crash or a blank (Tasks 3, 6).
2. A vehicle or stop switched off after its sightings were saved on the phone: the page must cope with a `stopId` that has no matching stop (Task 6).
3. Submitting a report twice quickly: only one report is made (Tasks 3, 6).
4. A very long note or name: wraps without breaking the page (Tasks 5, 6).
5. A signed-out student with waiting reports: told to sign in, reports not lost (Task 5).

---

### Task 1: Foundation (done by the lead)

`API/` skeleton, migrations, `src/http.ts`, `src/session.ts`, `src/index.ts`, `test/helpers.ts`; `FRONTEND/` packages, images, `src/lib/*`, `src/hooks/*`, `src/sw.js`, `src/test/*`.

### Task 2: Sign-in and admin API

**Files:** Modify `API/src/routes/auth.ts`, `API/src/routes/admin.ts`. Create `API/src/google.ts`, `API/test/auth.test.ts`, `API/test/admin.test.ts`.

**Consumes:** `ApiError`, `readBody(c, zodSchema)`, `readId(c)`, `AppEnv` from `../http`; `startSession(c, userId)`, `endSession(c)`, `adminOnly`, `requireUser(c)`, `isAdminEmail(env, email)` from `../session`; test helpers `call`, `signedIn`, `asAdmin`, `addSighting`.
**Produces:** the `/config`, `/auth/*` and `/admin/*` routes in the spec. Paths inside `auth.ts` start `/config`, `/auth/...`; paths inside `admin.ts` start `/vehicles` etc. because `index.ts` mounts it at `/admin`.

- [ ] **Step 1:** `src/google.ts` exports `type GoogleProfile = { sub: string; email: string; name: string }` and `verifyGoogleCredential(credential: string, env: Env, keys?: JWTVerifyGetKey): Promise<GoogleProfile>`. `keys` defaults to a module-level `createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))`, so tests can pass `createLocalJWKSet`.
  - Verify with jose `jwtVerify`: `issuer: ['https://accounts.google.com', 'accounts.google.com']`, `audience: env.GOOGLE_CLIENT_ID`, `algorithms: ['RS256']`, `requiredClaims: ['sub', 'exp']`.
  - If `env.GOOGLE_CLIENT_ID` is empty, or verification fails, or `email`/`sub` is not a string, or `email_verified !== true`: `401 INVALID_CREDENTIAL`.
  - If `hd !== env.ALLOWED_EMAIL_DOMAIN` or the lower-cased email does not end with `@` + that domain: `403 WRONG_DOMAIN` with message `Please use your @up.edu.ph account.` (built from the setting).
  - Return the email in lower case. `name` falls back to the part before `@`.
- [ ] **Step 2:** `auth.ts` routes.
  - `GET /config`: `devLogin` is `isDevLoginAllowed(c)`: `env.DEV_LOGIN === 'true'` AND the request URL hostname is `localhost` or `127.0.0.1`. Both conditions are required.
  - `POST /auth/google`: body `{ credential: string min 1, max 4096 }`.
  - `POST /auth/dev`: `404 NOT_FOUND` unless `isDevLoginAllowed(c)`. Body `{ email }`, lower-cased, must be a valid address ending in the allowed domain, else `403 WRONG_DOMAIN`. Its `google_sub` is `null` and its name is the part before `@`.
  - Both use one local function `signIn(c, { sub, email, name })`: insert the user if new, with `INSERT ... ON CONFLICT(email) DO UPDATE SET name = excluded.name, google_sub = COALESCE(excluded.google_sub, users.google_sub) RETURNING id, suspended`. If suspended: `403 SUSPENDED`, message `This account is suspended. Please contact an admin.`, and no session. Otherwise `startSession`.
  - `POST /auth/sign-out`: `endSession`, works for guests too.
- [ ] **Step 3:** `admin.ts`: `admin.use(adminOnly)` first, then the routes.
  - Vehicle body: `plateNumber` (trim, upper-case, spaces removed, 2 to 10 characters), `bodyNumber` (trim, 1 to 10), `type` `'ikot' | 'toda'`, `isActive` boolean default true. PATCH accepts any non-empty subset, and must NOT apply the default for `isActive` when it is absent.
  - Stop body: `name` (trim, 1 to 60), `description` (trim, max 200, default `''`), `lat` (-90 to 90) and `lng` (-180 to 180) both numbers or both null (default null), `sortOrder` integer 0 or more, `isActive` boolean default true. PATCH accepts any non-empty subset; if either `lat` or `lng` is present, both must be.
  - PATCH with an unknown id: `404 NOT_FOUND`. A duplicate plate or stop name (D1 error text contains `UNIQUE constraint failed`): `409 ALREADY_EXISTS`.
  - Build the PATCH `SET` clause from a fixed map of allowed field to column name, never from request keys.
  - Vehicles are ordered by `type, body_number`; stops by `sort_order, id`.
  - `GET /sightings`: newest first by `seen_at`, 50 per page. `before` is optional; when present return `seen_at < before`. `nextBefore` is the last row's `seenAt` when there are more rows, else `null`. Fetch 51 rows to know. Use LEFT JOIN for users and stops, because device sightings will have neither.
  - `PATCH /sightings/:id` body `{ hidden: boolean }` (id is text; do not use `readId`).
  - `GET /users`: optional `search` matches name or email anywhere, case-insensitively, with `%`, `_` and `\` escaped (`LIKE ? ESCAPE '\'`). At most 50, ordered by name. `isAdmin` comes from `isAdminEmail`.
  - `PATCH /users/:id` body `{ suspended: boolean }`. Admins cannot be suspended: `409 CANNOT_SUSPEND_ADMIN`. Suspending also deletes that user's sessions, in the same `DB.batch`.
- [ ] **Step 4:** Tests. `auth.test.ts`: generate an RS256 key pair with jose and test `verifyGoogleCredential` for: valid; wrong audience; expired; wrong issuer; unverified email; `hd` missing (a personal Gmail); a look-alike email `x@notup.edu.ph`; signed by a different key. Test over HTTP: dev login sets an `HttpOnly` cookie that makes `GET /api/config` and an admin route work for `admin@up.edu.ph`; dev login refuses other domains; dev login is 404 on another hostname (request `https://campusorbit.example/api/auth/dev` with a matching Origin); the same email twice makes one user; a suspended user cannot sign in; sign-out ends the session on the server (the old cookie no longer works). `admin.test.ts`: guest 401 and student 403 on EVERY admin route (table-driven); create, edit and duplicate for vehicles and stops; PATCH `{ plateNumber }` alone leaves a switched-off vehicle off; half a coordinate refused; hiding works; paging returns every row once across 51 or more sightings; search treats `%` literally; suspending signs the user out; suspending an admin refused.
- [ ] **Step 5:** `cd API && npx tsc --noEmit && npx vitest run test/auth.test.ts test/admin.test.ts` passes.

### Task 3: Transit, sightings and account API

**Files:** Modify `API/src/routes/transit.ts`, `sightings.ts`, `me.ts`, `API/src/nightly.ts`. Create `API/src/rules.ts`, `API/test/transit.test.ts`, `API/test/sightings.test.ts`, `API/test/me.test.ts`, `API/test/nightly.test.ts`.

**Consumes:** as Task 2.
**Produces:** `/transit`, `/usual-times`, `/sightings`, `/sightings/:id/confirm`, `/me`, `/leaderboard`, and `runNightly(env, now)`.

- [ ] **Step 1:** `src/rules.ts` holds the numbers: `POINTS_PER_REPORT = 10`, `DAILY_POINTS_CAP = 100`, `POINTS_PER_LEVEL = 100`, `MIN_GAP_MS = 270_000` (comment: the phone enforces 300 s; the 30 s difference absorbs slow uploads), `MAX_REPORT_AGE_MS = 86_400_000`, `CONFIRM_WINDOW_MS = 1_800_000`, `RECENT_PER_VEHICLE = 5`, `MANILA_OFFSET_MS = 28_800_000`; and `manilaDayStart(ms: number): number` = `Math.floor((ms + MANILA_OFFSET_MS) / 86_400_000) * 86_400_000 - MANILA_OFFSET_MS`.
- [ ] **Step 2:** `GET /transit`, using one `DB.batch` of two queries. Active stops by `sort_order, id`. Active vehicles LEFT JOINed to their 5 newest unhidden sightings:

```sql
SELECT v.id AS vehicle_id, v.plate_number, v.body_number, v.type,
       s.id, s.stop_id, s.lat, s.lng, s.note, s.seen_at,
       (SELECT COUNT(*) FROM confirmations c WHERE c.sighting_id = s.id) AS confirmations
FROM vehicles v
LEFT JOIN sightings s ON s.id IN (
  SELECT id FROM sightings WHERE vehicle_id = v.id AND hidden = 0
  ORDER BY seen_at DESC LIMIT 5)
WHERE v.is_active = 1
ORDER BY v.body_number, v.id, s.seen_at DESC
```

  Group rows by vehicle in JavaScript. A vehicle with no sightings has `sightings: []`. `serverTime` is `Date.now()`. `GET /usual-times` returns rows for active stops ordered by stop, then hour.
- [ ] **Step 3:** `POST /sightings` (requires a user). Body: `id` UUID, `vehicleId` and `stopId` positive integers, `note` string trimmed, max 200, default `''`, `seenAt` and `sentAt` non-negative integers.
  - `age = sentAt - seenAt`. `age < 0`: `422 IN_FUTURE`. `age > MAX_REPORT_AGE_MS`: `422 TOO_OLD`, message `This report is more than 24 hours old.`
  - `seen = receivedAt - age`.
  - In one `DB.batch`, look up the active vehicle, the active stop, and any existing sighting with this id. If the id exists with the same user, answer 200 with the stored `{ id, seenAt, points }` BEFORE any other check, including age. Another user's id: `409 ID_TAKEN`. Missing or inactive: `422 UNKNOWN_VEHICLE` / `422 UNKNOWN_STOP`.
  - Insert with this one statement, so the cooldown cannot be raced:

```sql
INSERT INTO sightings (id, source, user_id, vehicle_id, stop_id, note, seen_at, received_at, points)
SELECT ?1, 'student', ?2, ?3, ?4, ?5, ?6, ?7,
  CASE WHEN (SELECT COALESCE(SUM(points), 0) FROM sightings
             WHERE user_id = ?2 AND seen_at >= ?8 AND seen_at < ?8 + 86400000) + ?9 <= ?10
       THEN ?9 ELSE 0 END
WHERE NOT EXISTS (SELECT 1 FROM sightings
                  WHERE user_id = ?2 AND seen_at > ?6 - ?11 AND seen_at < ?6 + ?11)
ON CONFLICT (id) DO NOTHING
RETURNING points
```

  - No row returned: look the id up again. If this user now owns it (the same report arrived twice at once), answer 200 with it. Otherwise `409 COOLDOWN`, message `You can report once every 5 minutes.`
  - Success: 201.
- [ ] **Step 4:** `POST /sightings/:id/confirm`. Not found or hidden: 404. Own sighting: `409 OWN_SIGHTING`. `seen_at` older than `CONFIRM_WINDOW_MS`: `422 TOO_OLD`. `INSERT ... ON CONFLICT DO NOTHING`, so repeating is harmless. Returns the new count.
- [ ] **Step 5:** `GET /me` as in the spec: `points` and `reportCount` count only `hidden = 0`; `recent` is the 5 newest including hidden ones, using a LEFT JOIN on stops. `pointsToNextLevel = 100 - points % 100`. `GET /leaderboard` (requires a user): top 10 by points then name, unhidden sightings, not suspended, points above 0. Name `Sam Reyes Cruz` becomes `Sam C.`; a single name stays as is. Ties share a rank (1, 2, 2, 4). Do not return emails or ids.
- [ ] **Step 6:** `runNightly(env, now)`: in one `DB.batch`, delete sessions with `expires_at <= now`, delete all `usual_times`, and refill them:

```sql
INSERT INTO usual_times (stop_id, hour, days_seen)
SELECT stop_id, CAST(strftime('%H', seen_at / 1000 + 28800, 'unixepoch') AS INTEGER),
       COUNT(DISTINCT (seen_at + 28800000) / 86400000)
FROM sightings
WHERE hidden = 0 AND stop_id IS NOT NULL AND seen_at >= ?1
GROUP BY 1, 2
HAVING COUNT(DISTINCT (seen_at + 28800000) / 86400000) >= 3
```

  with `?1 = now - 28 * 86_400_000`.
- [ ] **Step 7:** Tests, at least: no sightings gives `[]`; only the 5 newest, newest first; a late report does not replace a newer sighting; hidden and inactive rows absent; the public body contains no user id, name or email; guest 401; a valid report earns 10; the same id twice gives one row and 200; ten simultaneous different reports give exactly one 201; a phone clock one year wrong still stores roughly the right time; 280 s apart accepted and 260 s apart refused, including when the older one arrives second; 24 h old accepted and just over refused; the 11th report in a Manila day earns 0; the day boundary is Manila midnight, not UTC; note of 201 characters refused; inactive vehicle refused; confirm rules; hidden reports lose points; leaderboard ties and names; nightly needs 3 distinct days, uses Manila hours and removes only expired sessions.
- [ ] **Step 8:** `cd API && npx tsc --noEmit && npx vitest run test/transit.test.ts test/sightings.test.ts test/me.test.ts test/nightly.test.ts` passes.

### Task 4: Page stubs (done by the lead)

`src/components/VehicleList.jsx`, `src/pages/VehiclesPage.jsx`, `ReportPage.jsx`, `DashboardPage.jsx`, `src/pages/admin/AdminPage.jsx` exist as stubs, so Tasks 5 and 6 can run together.

### Task 5: App shell, home, about and sign-in

**Files:** Modify `FRONTEND/index.html`, `tailwind.config.js`, `src/main.jsx`, `src/App.jsx`, `src/index.css`, `src/components/layout/Layout.jsx`, `src/components/ui/Navbar.jsx`, `Footer.jsx`, `AboutIdCard.jsx`, `AboutIdCard.css`, `src/pages/HomePage.jsx`, `AboutPage.jsx`, `LoginPage.jsx`. Create `public/_headers`, `src/components/StatusBar.jsx`, `src/components/UpdatePrompt.jsx`, `src/components/GoogleSignIn.jsx`, `src/pages/PrivacyPage.jsx`, `src/pages/shell.test.jsx`. Delete `src/pages/SignUpPage.jsx`, `src/features/auth`, `src/features/home`, `src/features/about`, `src/components/home`, `src/utils/api.js`, `src/api`.

**Consumes:** `useAccount`, `useOutbox`, `useAutoSend`, `useTransit` (see their comments); `api`, `ApiError`; `VehicleList` (default export, no props); `cn` from `@/utils/cn`; tests use `renderPage`, `fakeServer` from `@/test/render`.
**Produces:** routes and these CSS classes, used by Task 6: `orbit-container` (page width and side padding), `orbit-card`, `orbit-h1`, `orbit-input` (inputs and selects), `orbit-btn-maroon`, `orbit-btn-green`.

- [ ] **Step 1:** `index.html`: remove the Font Awesome link; icon `/icons/icon-192.png`, `apple-touch-icon` `/icons/apple-touch-icon.png`, `theme-color` `#840000`, a one-line description, `viewport-fit=cover`.
- [ ] **Step 2:** `index.css`: import `@fontsource-variable/plus-jakarta-sans` in `main.jsx` and use `'Plus Jakarta Sans Variable', sans-serif` for body and display (also in `tailwind.config.js` for `sans`, `display`, `body`; `mono` becomes the system monospace stack). `--page-px`: 16px, 32px from 768px, 64px from 1024px. `.orbit-h1`: `clamp(2rem, 6vw, 3.5rem)`, defined once. `.orbit-card` padding 20px, 32px from 768px. `.content-wrapper` bottom padding 48px. Add a global `:focus-visible` outline (3px solid `#840000`, offset 2px; white inside the nav and footer) and a `prefers-reduced-motion` rule. Then delete every class no longer used anywhere: check each with `grep -rn` across `src`.
- [ ] **Step 3:** `main.jsx`: `QueryClientProvider` with `retry: 1`, `refetchOnWindowFocus: true`. `App.jsx` routes: `/`, `/vehicles`, `/report`, `/about`, `/privacy`, `/login`, `/dashboard`, `/admin/*`; redirects `/units` to `/vehicles`, `/ping` to `/report`, `/signup` to `/login`; a plain 404. Load `AdminPage` with `React.lazy` inside `Suspense`.
- [ ] **Step 4:** `Layout.jsx`: skip link to `#main`, `Navbar`, `StatusBar`, one `<main id="main">` (pages must not add their own), `Footer`, `UpdatePrompt`. Calls `useAutoSend(account?.user.id)`.
- [ ] **Step 5:** `Navbar.jsx`: links Home, Vehicles, Report, About, and My account when signed in or Sign in when not, plus Admin when `account.user.isAdmin`. Below `md` a menu button (`aria-expanded`, `aria-controls`, 44 px) opens a vertical list that closes on navigation and on Escape. Logos: `orbit.png`, `up.webp`. No user dropdown. `Footer.jsx`: the same links plus Privacy; remove the four fake social icons, `Terms of Use`, and the university copyright line, which the project has no right to claim; say `A student project at UP Mindanao.`
- [ ] **Step 6:** `StatusBar.jsx`, `role="status"`, shown only when relevant. In priority order: rejected reports (`1 report was not accepted`, link to `/dashboard`); waiting reports while signed out (`Sign in to send 2 saved reports`, link to `/login`); offline (`You're offline. Showing sightings from 12 min ago.`, plus ` 2 reports will be sent when you're back online.` when some wait; if nothing was ever downloaded, `You're offline. Connect once to download stops and vehicles.`). Use `formatAge(updatedAgo)`. Correct singular and plural.
- [ ] **Step 7:** `UpdatePrompt.jsx`: `useRegisterSW` from `virtual:pwa-register/react`; when `needRefresh`, a small bar `A new version is ready.` with `Update` (`updateServiceWorker(true)`) and `Later`. In tests mock the virtual module with `vi.mock`.
- [ ] **Step 8:** `HomePage.jsx`: hero with `hero.webp`, title `Know where the jeep was last seen`, text `Student-reported ikot sightings for UP Mindanao. Works even with weak signal.`, buttons `See vehicles` and `Report a sighting`; section `Latest sightings` with `<VehicleList />`; section `How it works` with three steps (`See a jeep`, `Report it`, `Everyone knows`) as an ordered list; a tip: `Open CampusOrbit on Wi-Fi before you head out, so the latest sightings are saved on your phone.` No invented statistics.
- [ ] **Step 9:** `AboutPage.jsx`: keep the story and the team's names, roles, bios, links and photos exactly, moving `teamData` to a constant in the file and using the `.webp` photos. Replace the overlapping card fan with a normal grid (1 column, 3 from `lg`). Social links get `aria-label` such as `Jed on GitHub`, `target="_blank" rel="noreferrer"`. Drop the version box and the fake registration ids. `PrivacyPage.jsx`, short: what is stored (name, UP email, your reports), who sees names (signed-in students see first name and last initial on the leaderboard, admins see full details), what is saved on the phone, and that public pages show no names.
- [ ] **Step 10:** `LoginPage.jsx`: already signed in: `<Navigate to="/dashboard" replace />`. Loads `/config` with TanStack Query. Offline: `You need a connection to sign in.` with a Try again button. With `googleClientId`: `GoogleSignIn`. Without it and without `devLogin`: `Sign-in isn't set up yet.` With `devLogin`: an email field and `Sign in (development only)`. After success call `refresh()` from `useAccount` and go to `/dashboard`. Show `error.message` in a `role="alert"`. `GoogleSignIn.jsx` takes `{ clientId, onCredential }`, loads `https://accounts.google.com/gsi/client` once, calls `google.accounts.id.initialize({ client_id, callback, hd: 'up.edu.ph' })` and `renderButton`; if the script fails to load, says so.
- [ ] **Step 11:** `public/_headers`:

```
/*
  Content-Security-Policy: default-src 'self'; script-src 'self' https://accounts.google.com/gsi/client; frame-src https://accounts.google.com/gsi/; connect-src 'self' https://accounts.google.com/gsi/; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; img-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Cross-Origin-Opener-Policy: same-origin-allow-popups
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/assets/*
  Cache-Control: public, max-age=31536000, immutable
```

- [ ] **Step 12:** `shell.test.jsx`: each status bar message, including singular and plural and none when all is well; the menu opens, and closes on Escape; the Admin link shows only for admins; login in all four states; dev login posts the email and reaches the dashboard; a wrong-domain error is shown.
- [ ] **Step 13:** `cd FRONTEND && npx vitest run src/pages/shell.test.jsx && npx vite build && npx eslint <your files>` passes.

### Task 6: Vehicles, report, account and admin pages

**Files:** Modify the Task 4 stubs. Create `src/components/ConfirmButton.jsx`, `src/pages/admin/{AdminVehicles,AdminStops,AdminSightings,AdminUsers}.jsx`, `src/pages/student.test.jsx`, `src/pages/admin/admin.test.jsx`. Delete `src/pages/UnitsPage.jsx`, `PingPage.jsx`, `src/features/{ping,units,dashboard,admin}`, `src/pages/admin/{AdminPingsPage,AdminUnitsPage}.jsx`, `src/pages/admin/Admin.css`.

**Consumes:** `useTransit()`, `useUsualTimes()`, `useAccount()`, `useOutbox()`, `useReport()` (see their comments); `cooldownLeft`, `discardReport` from `@/lib/outbox`; everything in `@/lib/time`; CSS classes from Task 5; `renderPage`, `fakeServer`.

- [ ] **Step 1:** `VehicleList.jsx` (no props). `loading`: `Loading sightings...`. `empty`: `No sightings saved on this phone yet. Connect to the internet once to download them.` No vehicles: `No vehicles are running in the pilot right now.` Otherwise a grid of cards (1 column, 2 from `md`): plate number, `Body no. 01`, the latest stop name, `formatAge(now - seenAt)` with `formatClock(seenAt)`, the note if any, `Confirmed by 3 students` (or `1 student`) when above 0, and `ConfirmButton`. When `now - seenAt >= OLD_AFTER_MS`, show a text label `Old sighting` and muted styling (never colour alone). No sightings: `No sightings yet`. An unknown `stopId`: `Unknown stop`. A `<details>` titled `Earlier sightings` lists the other sightings with stop and time, when there are any.
- [ ] **Step 2:** `ConfirmButton.jsx` `{ sighting, now }`: `I see it too`. Render nothing when signed out, when the sighting is old, or when its id is in `account.recent`. Uses `useMutation` to `POST /sightings/:id/confirm`, then invalidates `['transit']`. Disabled while sending; after success shows `Confirmed`. On error shows `error.message`.
- [ ] **Step 3:** `VehiclesPage.jsx`: heading `Vehicles`, `Updated 2 min ago`, a `Refresh` button, `VehicleList`, then `Usual times by stop`: each stop with its hours, such as `8 AM, 12 PM, 5 PM`, and the note `Based on student reports from the last 28 days. Not an official schedule.` When empty: `Usual times will appear after a few days of reports.`
- [ ] **Step 4:** `ReportPage.jsx`: heading `Report a sighting`. Signed out: explain, with a link to `/login`. Otherwise a form: vehicle `<select>` (`VFK307 (body no. 01)`; chosen automatically when there is only one), stop `<select>`, optional note `<textarea maxLength={200}>` with a counter, submit `Report sighting`. Missing choices show a message linked with `aria-describedby` and move focus to the first one. During the cooldown the button is disabled and says `You can report again in 4:32`, counting down each second. Guard against double submission with a ref. Results in a `role="status"`: sent `Thanks! Your sighting is live.`; saved `Saved on your phone. It will be sent when you have signal.`; rejected: the report's `reason` from the outbox. After sent or saved, clear the form. Nothing downloaded yet: the same message as `VehicleList`.
- [ ] **Step 5:** `DashboardPage.jsx`: heading `My account`. Not loaded: `Loading...`. Guest: `<Navigate to="/login" replace />`. Shows name and email; level, points, `30 points to level 3` and a `<progress>` with a label; `Waiting to send` (this user's pending reports: vehicle, stop, time) and `Not accepted` (reason and a `Dismiss` button that calls `discardReport`), each only when non-empty; `Recent reports` from `account.recent` (hidden ones say `Hidden by an admin`); `Top reporters` from `GET /leaderboard`, query key `['leaderboard']`, marking `(you)`, or `Connect to see the leaderboard.`; and `Sign out`, which when offline says `You need a connection to sign out.` If reports are waiting, first show an inline warning, `2 reports haven't been sent. They'll stay on this phone until you sign in again.`, with `Sign out anyway` and `Cancel`.
- [ ] **Step 6:** `AdminPage.jsx`: guests and non-admins get `Only admins can see this page.` Tabs are real links: `/admin` (sightings), `/admin/vehicles`, `/admin/stops`, `/admin/users`, using nested `<Routes>`. Every admin query key starts with `'admin'`. Each page shows loading, error with `Try again`, and empty states. Vehicles and stops: a list, an add form and an edit form in place, and a `Switch off` / `Switch on` button; changes also invalidate `['transit']`. Stop coordinates are two optional number inputs; empty becomes `null`. Send `sortOrder` as a number. Sightings: a stacked list on phones; vehicle, stop, seen time, received time when more than 2 minutes later (`Sent late`), note, reporter, confirmations, `Hide` / `Show`; `Load more` uses `nextBefore`. Users: search box (sent 300 ms after typing stops), report count, `Suspend` / `Unsuspend` with an inline second step before suspending; admins have no such button.
- [ ] **Step 7:** Tests. `student.test.jsx`: every `VehicleList` state, including no sightings, unknown stop and old; offline shows saved data; report sent, saved offline and rejected; double click makes one request; validation focuses the first field; cooldown disables the button; dashboard waiting and rejected lists, and dismissing; the sign-out warning; guests are redirected. `admin.test.jsx`: a student is refused; add a vehicle sends the right body; an `ALREADY_EXISTS` error is shown; an empty coordinate is sent as `null`; hide; load more; suspend needs two clicks.
- [ ] **Step 8:** `cd FRONTEND && npx vitest run src/pages/student.test.jsx src/pages/admin && npx eslint <your files>` passes.

### Task 7: Integration (done by the lead)

- [ ] Review every changed file against this plan. Run all tests, type checks, lint and the build.
- [ ] Run the real app with a local D1 and drive it in a phone-sized browser: sign in, report, go offline, reload, report offline, return online, check it was sent; admin flows; service worker update.
- [ ] Remove `BACKEND/` and unused images. Rewrite `docs/01-how-it-works.md`, `docs/02-tech-stack.md` and `README.md`; add `docs/03-setup-and-deploy.md`.
- [ ] Untangle pass, then a fresh whole-branch review.
