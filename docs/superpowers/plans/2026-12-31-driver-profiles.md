# Driver Profiles Implementation Plan

**Goal:** Students see who drives each jeep, open a driver's page, and rate them.

**Architecture:** A `drivers` table hangs off `vehicles`, with ratings in `driver_ratings`. `/transit` carries each driver's name and average, so Home works offline. The driver page downloads the rest. Tasks 2, 3 and 4 depend only on Task 1 and on the agreement in the spec, so they are built at the same time in separate worktrees.

**Spec:** `docs/superpowers/specs/2026-12-31-driver-profiles-design.md`. It wins over this plan.

## Global constraints

- Change only the files your task owns. If another file must change, say so in your report.
- No new dependencies.
- The website must work with a saved `transit` whose vehicles have no `driver` field. The old website must work with the new API.
- Public answers never include a user id, name, email, or the exact time of a review.
- Follow the code around you: short comments that say why, `orbit-` classes, plain English on screen, no dashes as punctuation in copy. Never write "he" or "she" about a driver.
- Keyboard focus, screen reader messages, 44 px targets, dark mode, forced colours, reduced motion and 4.5 to 1 contrast all stay as good as they are.
- Tests first for behaviour. The checks of the package you changed must pass with no new warnings.
- Commit messages: a plain sentence like the existing ones. Never credit Claude, Anthropic or any AI. Do not push.

## Review focus

1. Two admins add a driver to one jeep at once: one gets 409, and nobody's ratings are lost (Task 2).
2. A student changes a review an admin hid: it stays hidden and out of the average (Task 2).
3. A file named `.webp` that is something else: refused, and never served (Task 2).
4. A phone that has not refreshed since the update opens Home (Task 4).
5. A long nickname or an unbroken comment on a 320 px phone: nothing scrolls sideways (Tasks 3 and 4).

## Task 1: Foundation

**Files:** `SHARED/rules.ts`, `FRONTEND/src/drivers/{DriverPhoto,Stars}.jsx`, `FRONTEND/src/lib/queryKeys.js`, `FRONTEND/src/test/fixtures.js`

**Produces:** the shared constants; `<DriverPhoto src className />`, decorative, which shows the drawing without a photo or when it cannot load; `<Stars value className />`, decorative; `queryKeys.driver(id)` and `queryKeys.driverReviews(id)`, both under `transit`; the fixture `driver(overrides)`.

## Task 2: API

**Files:** `API/migrations/0006_drivers.sql`, `API/src/drivers.ts`, `API/src/routes/drivers.ts`, `API/src/routes/admin/{drivers,reviews,index}.ts`, `API/src/routes/transit.ts`, `API/src/{index,accounts,http,rules}.ts`, `API/test/`

Tables, sums, every route in the spec, and `eraseUser` deleting ratings. `Cache-Control: no-store` stays the default, and the photo sets its own.

Tests: every row of the spec's table; guests get 401 and students 403 on all admin routes; one rating per student, and changing it moves the average; hidden ratings leave the average, counts and list, and stay hidden when changed; changing a driver deletes the old one and their ratings, and a conflict deletes nothing; ids are not reused; bad stars, unknown or repeated tags, long comments and fake photos are refused; no public answer contains the student's id, name, email or an exact time; deleting an account deletes its ratings and corrects the averages; paging neither skips nor repeats.

## Task 3: Admin screens

**Files:** `FRONTEND/src/admin/`

Drivers inside Vehicles (add, edit, change, remove, photo), the Reviews section, and shrinking photos.

Tests: the nickname is the heading and the plate is below; each action sends what the spec says; changing and removing ask first and name what is deleted; a picture that cannot be read says so; hiding a review.

## Task 4: Public pages

**Files:** `FRONTEND/src/drivers/`, `FRONTEND/src/pages/HomePage.jsx`, `FRONTEND/src/transit/VehicleList.jsx`, `FRONTEND/src/app/App.jsx`, `FRONTEND/src/account/`, `FRONTEND/src/tour/tips.js`, `FRONTEND/src/styles/drivers.css`, `FRONTEND/src/index.css`

Home section, name on the jeep cards, driver page, rating dialog, returning to the driver after signing in, and a tip for the help button.

Tests: Home with and without drivers and with old saved data; the page with reviews, without any, offline and not found; a guest is sent to sign up and comes back; rating for the first time and changing it; a failed rating keeps what was typed; Show more.

## Task 5: Words, review and proof

**Files:** `docs/`, `FRONTEND/src/legal/`

Policies and docs match what is stored. A fresh reviewer reads the whole branch. The real app is used in a browser at 320, 390, 768 and 1280 pixels, in light and dark.
