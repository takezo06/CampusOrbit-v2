# CampusOrbit: how the tech stack works

This is the technical companion to [01-how-it-works.md](01-how-it-works.md). It describes the code at commit `cd523cd`.

- [Stack](#stack)
- [Architecture](#architecture)
- [Running it locally](#running-it-locally)
- [Database](#database)
- [Backend](#backend)
- [API reference](#api-reference)
- [Admin panel](#admin-panel)
- [Frontend](#frontend)
- [Request walkthroughs](#request-walkthroughs)
- [Known issues](#known-issues)

## Stack

| Layer | Technology | Role |
|---|---|---|
| Frontend | React 19.2, Vite 8 | Single-page app, in plain JavaScript |
| Routing | React Router 7 | Client-side pages |
| Forms | React Hook Form 7, Zod 4 | Form state and validation |
| HTTP | Axios 1.16 | Calls the API and attaches the token |
| Styling | Tailwind CSS 3.4 | Utilities plus custom `orbit-*` classes |
| Backend | PHP 8.3+, Laravel 13.8 | JSON API |
| Authentication | Laravel Sanctum 4 | Bearer tokens |
| Admin | Filament 5.6 | Server-rendered admin panel |
| Database | MySQL (in `.env.example`) | Also stores cache and sessions |
| Tests | Pest 4 | Only the two example tests exist |

**Installed but unused:** TanStack Query, Zustand, Framer Motion, and Lucide on the frontend, and Socialite (Google login) on the backend. Data fetching uses `useEffect` and `useState`, and icons come from a Font Awesome CDN link in `index.html`.

## Architecture

```mermaid
flowchart TD
    SPA[React SPA :5173] -->|JSON + token| API[Laravel /api :8000]
    ADM[Admin browser] -->|session cookie| FIL[Filament /admin :8000]
    API --> EL[Eloquent models]
    FIL --> EL
    EL --> DB[(MySQL)]
    API --> CA[Cache: cooldowns]
    CA --> DB
```

The frontend and backend are separate apps in one repository. They share no code and communicate only over HTTP. Laravel serves both the API and the admin panel, with a different login method for each:

- **API:** a Sanctum token in the `Authorization` header.
- **Filament:** a normal Laravel session cookie.

Logging in to one doesn't log you in to the other.

```text
CampusOrbit-v2/
├── BACKEND/
│   ├── app/
│   │   ├── Filament/          admin resources and widgets
│   │   ├── Http/Controllers/  API endpoints
│   │   ├── Http/Middleware/   role check, ping cooldown
│   │   ├── Http/Requests/     ping validation
│   │   ├── Models/            User, Vehicle, Location, Ping
│   │   └── services/          GamificationService
│   ├── config/gamification.php
│   ├── database/              migrations and seeders
│   └── routes/                api.php and web.php
└── FRONTEND/src/
    ├── pages/                 what each route renders
    ├── features/              one logic hook per page
    ├── components/            layout, navbar, footer, home hub
    ├── utils/api.js           the Axios client in use
    └── index.css              design tokens and orbit-* classes
```

## Running it locally

You need PHP 8.3+ with the `intl`, `iconv`, and `pdo_mysql` extensions, Composer, Node, and a running MySQL server. Create a database called `backend`, or set another name in `.env`.

Backend, at `http://localhost:8000`:

```bash
cd BACKEND
composer install
cp .env.example .env      # then set the DB_* values
php artisan key:generate
php artisan migrate --seed
php artisan serve
```

Frontend, at `http://localhost:5173`:

```bash
cd FRONTEND
npm install
npm run dev
```

Open the site as `localhost`, not `127.0.0.1`. CORS allows only `http://localhost:5173`.

Seeding creates 3 admins, 4 passengers, 8 locations, 4 vehicles, and 25 pings. Every seeded account, admins included, uses the password `password`, so never seed a public server.

### Settings

| Setting | Where | Value |
|---|---|---|
| Points per ping | `GAMIFICATION_POINTS_PER_PING` | 10 |
| Points per level | `GAMIFICATION_LEVEL_THRESHOLD` | 100 |
| API address | Hardcoded in `FRONTEND/src/utils/api.js` | `http://127.0.0.1:8000/api` |
| Allowed origin | Hardcoded in `BACKEND/config/cors.php` | `http://localhost:5173` |
| Ping cooldown | Hardcoded in two places | 2 and 5 minutes |
| Time zone | `BACKEND/config/app.php` | `Asia/Manila` |

The API address and allowed origin must both change before deployment.

## Database

```mermaid
erDiagram
    users ||--o{ live_pings : sends
    vehicles ||--o{ live_pings : "seen in"
    locations ||--o{ live_pings : "seen at"
    users {
        bigint user_id PK
        string username UK
        string email UK
        enum role
        int points
        int level
        datetime last_ping_time
    }
    vehicles {
        bigint vehicle_id PK
        string plate_number UK
        string body_number
        enum vehicle_type
        bool is_active
    }
    locations {
        bigint location_id PK
        string location_name UK
        text description
    }
    live_pings {
        bigint ping_id PK
        bigint user_id FK
        bigint vehicle_id FK
        bigint location_id FK
        enum type
        string note
        timestamp timestamp
    }
```

- Primary keys are named (`user_id`, `ping_id`), not Laravel's default `id`. Models set `$primaryKey`, and relationships name their keys explicitly.
- The `Ping` model maps to the `live_pings` table.
- `vehicle_type` and `type` are `ikot` or `toda`. `role` is `passenger`, `driver`, or `admin`.
- `live_pings.type` duplicates the vehicle's type. It is required and has no default.
- `live_pings.destination_id` and `status` exist but nothing uses them.
- Deleting a user deletes their pings. Deleting a vehicle or location that has pings is blocked by the foreign key.
- `personal_access_tokens`, `cache`, `cache_locks`, and `sessions` support the framework.

## Backend

A typical request goes from route to middleware, form validation, controller, model, and then JSON. Most responses share one shape:

```json
{ "success": true, "data": {}, "message": "optional" }
```

Framework-generated errors, such as validation failures and 401s, use Laravel's own format without `success`.

### Authentication

`AuthController` handles registration, login, and logout.

- **Register** validates the input, creates a passenger, and returns a token. The `@up.edu.ph` rule is not checked here, only in the browser.
- **Login** accepts an email or username in a field called `login`.
- **Logout** deletes only the token used for that request.

Tokens never expire (`expiration` is `null`). The login and registration routes define no rate limit.

### Creating a ping

`POST /api/pings` passes through these steps:

1. `auth:sanctum` identifies the user.
2. `PingCooldownMiddleware` returns 429 if the user has a cooldown. Otherwise it **starts a 2-minute cooldown immediately**.
3. `StorePingRequest` checks that the vehicle and location exist, and that the note is at most 255 characters.
4. `LivePingsController@store` checks a second, separate 5-minute cooldown.
5. In one database transaction, it creates the ping, awards points, and updates `last_ping_time`. It also sets the 5-minute cooldown in the cache.

`GamificationService` does the points math:

```text
level = floor(points / 100) + 1
```

### Finding the last known stop

`VehiclesController@index` loads every vehicle with all of its pings, newest first. It returns the newest as `lastLandmark` and the latest five as `routeHistory`. This is simple, but it loads the entire ping history on every request, so it will slow down as pings accumulate.

## API reference

All paths start with `/api`.

| Method | Path | Token | Purpose |
|---|---|---|---|
| POST | `/auth/register` | No | Create an account, returns a token |
| POST | `/auth/login` | No | Log in, returns a token |
| POST | `/auth/logout` | Yes | Revoke the current token |
| GET | `/auth/me` | Yes | Current user |
| GET | `/auth/dashboard` | Yes | User, level progress, 10 recent pings, ping count |
| GET | `/dashboard` | Yes | Same as `/auth/dashboard` |
| GET | `/stats` | Yes | Counts of locations, active vehicles, and drivers |
| GET | `/locations` | No | All stops |
| GET | `/vehicles` | No | All vehicles with last stop and history |
| GET | `/pings?limit=20` | No | Newest pings, up to 50 |
| POST | `/pings` | Yes | Submit a ping |

Request bodies:

```json
// POST /auth/register
{ "name": "...", "username": "...", "email": "...",
  "password": "...", "password_confirmation": "..." }

// POST /auth/login
{ "login": "username or email", "password": "..." }

// POST /pings
{ "vehicle_id": 1, "location_id": 2, "note": "optional" }
```

`routes/web.php` defines a second set of similar routes without the `/api` prefix, including admin-only create, update, and delete. The React app doesn't use them, and many are broken (see [Known issues](#known-issues)).

## Admin panel

Filament runs at `http://localhost:8000/admin`. `User::canAccessPanel()` lets in only users whose role is `admin`.

| Section | Available actions |
|---|---|
| Live Pings | View, filter, delete |
| Vehicles | Create, edit, delete, set active |
| Locations | Create, edit, delete |
| Users | Create, edit, delete, change role and points |

The panel's dashboard shows today's pings against yesterday's, active vehicles, registered users, all-time pings, and a top-10 leaderboard. Filament works on the models directly and doesn't go through the API.

## Frontend

`main.jsx` mounts `App.jsx`, which defines the routes. Every page renders inside `Layout`, between the navbar and footer.

Pages mostly follow one pattern: **a page component handles display, and a matching hook handles data.**

| Route | Page | Hook | API calls |
|---|---|---|---|
| `/` | `HomePage` | `useHomeLogic` | `/stats`, `/pings`, `/auth/dashboard` |
| `/units` | `UnitsPage` | `useUnitsLogic` | `/vehicles` |
| `/ping` | `PingPage` | `usePingLogic` | `/vehicles`, `/locations`, `POST /pings` |
| `/dashboard` | `DashboardPage` | `useDashboardLogic` | `/auth/me`, `/stats`, `/auth/dashboard` |
| `/login` | `LoginPage` | `useLoginLogic` | `/auth/login` |
| `/signup` | `SignUpPage` | `useSignUpLogic` | `/auth/register` |
| `/about` | `AboutPage` | `useAboutLogic` | None |
| `/admin/pings` | `AdminPingsPage` | `useAdminPingsLogic` | None, mock data |
| `/admin/units` | `AdminUnitsPage` | `useAdminUnitsLogic` | None, mock data |

`BentoHub`, the main block on the home page, is an exception: it fetches vehicles and locations and submits quick pings itself.

**Login state** is the `orbit_token` key in `localStorage`. An Axios interceptor in `utils/api.js` adds it to every request. On each page change, the navbar calls `/auth/me` and deletes the token if that call fails for any reason, including a network error.

**There is no shared state.** Each page fetches its own data when it opens. "Live" on the home page means polling every 30 seconds; there are no WebSockets.

**Styling** combines Tailwind utilities, `orbit-*` classes in `index.css`, and many hardcoded colors such as `#840000`. The named fonts (Plus Jakarta Sans, Sora, and others) are never loaded, so browsers use a fallback unless the font is installed.

## Request walkthroughs

### Logging in

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as Laravel
    participant D as MySQL
    B->>A: POST /api/auth/login
    A->>D: Find user
    A->>A: Check password hash
    A->>D: Save token hash
    A-->>B: Token and user
    B->>B: Store orbit_token
    B->>A: GET /api/auth/me
```

### Sending a ping, as designed

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as Laravel
    participant D as MySQL
    B->>A: POST /api/pings
    A->>D: Check token
    A->>D: Check and set cooldown
    A->>A: Validate input
    A->>D: Save ping
    A->>D: Update points
    A-->>B: 201 Created
```

This currently fails at "Save ping". See issues 1 and 2 below.

## Known issues

**Tested** means the failure was reproduced by running a copy of the code on Linux with PHP 8.5. No database was available, so **Read** issues come from reading the code.

### Breaks core features

| # | Issue | Fix | Basis |
|---|---|---|---|
| 1 | **Pings can't be saved.** `live_pings.type` is required, but the frontend doesn't send it, `StorePingRequest` doesn't accept it, and the controller doesn't set it. Strict MySQL rejects the insert. | In `LivePingsController@store`, set `type` from the vehicle's `vehicle_type` | Read |
| 2 | **`GET` and `POST /api/pings` return 500 on Linux.** The folder is `app/services` but the namespace is `App\Services`, so Composer skips the class. Windows and macOS usually hide this. | Rename the folder to `app/Services` | Tested |
| 3 | **Sign-up doesn't log the user in.** It stores the token as `token`, while everything else reads `orbit_token`. | Change the key in `useSignUpLogic.js` | Read |
| 4 | **Failed pings still start the cooldown.** The middleware sets it before validation, so a rejected ping blocks retries for 2 minutes. | Set the cooldown only after a successful save | Tested |
| 5 | **Two cooldowns disagree.** The middleware and frontend use 2 minutes, the controller 5. The effective wait is 5. | Keep one | Read |
| 6 | **Guests get no home page statistics.** `/api/stats` requires a token. | Move the route out of the protected group | Tested |

### Security

| # | Issue | Fix |
|---|---|---|
| 7 | `DEVELOPMENT_MODE = true` in `App.jsx` opens `/admin/*` to everyone. The impact is low today because the pages show only mock data. Turning it off locks out everyone, since the guard reads `auth_token` and `user_role`, which nothing sets. | Remove these pages and use Filament, or rebuild the guard |
| 8 | The `@up.edu.ph` rule is enforced only in the browser, so a direct API call can register any email. No email verification exists. | Validate on the server |
| 9 | API tokens never expire and sit in `localStorage`, where any injected script can read them. | Set an expiry in `config/sanctum.php` |
| 10 | Login and registration have no rate limit. | Add `throttle` middleware |

### Broken or unfinished code

| # | Issue | Basis |
|---|---|---|
| 11 | Vehicle show, create, update, and delete use a `Vehicles` class that doesn't exist. The model is `Vehicle`. | Show tested |
| 12 | `StoreVehicleRequest`, `StoreLocationRequest`, `StoreUserRequest`, and the `Users` model don't exist, so location create and update and all of `UsersController` can't work. `UsersController` has no routes. | Read |
| 13 | `GET /locations/{id}` in `web.php` calls a missing `show` method. | Tested |
| 14 | `POST /pings` in `web.php` uses the middleware name `ping.cooldown`, but only `cooldown` is registered. | Tested |
| 15 | Times in the Units "Details" window show as `--:--`. The API sends `"02:30 PM"`, which the page tries to parse as a full date. | Read |
| 16 | The Filament dashboard shows the leaderboard twice. `RecentPingsWidget` is a near copy of `TopUsersWidget`. | Read |
| 17 | The feature test fails because `/` has no route and returns 404. | Tested |
| 18 | `UserFactory` sets `email_verified_at`, a column that doesn't exist. | Read |
| 19 | The queue is set to `database`, but there is no `jobs` table. Nothing queues work yet, though `composer dev` starts a queue listener. | Read |
| 20 | The server allows 255-character notes, but the column holds 200. The frontend's Ping page limits them to 200. | Read |
| 21 | The frontend builds, but `npm run lint` reports 58 errors, many of them unused imports. | Tested |
| 22 | `up.png` is 8.1 MB and appears in the navbar on every page. | Tested |
| 23 | `api/auth.js` and `api/axiosInstance.js` are an unused duplicate of `utils/api.js`. | Read |

**Shown in the interface but not implemented:** Google sign-in, password recovery, "Remember username", and 30-minute ping expiry. The "50+ Daily Passengers" figure is hardcoded.

### Suggested order

Fix 1, 2, and 4 together, since all three affect sending a ping. Then fix 3 and 6, which are both very small. Handle 7 to 10 before any public deployment.
