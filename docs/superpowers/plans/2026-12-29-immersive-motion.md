# Motion and Rewards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Points land at the tap, confirming earns points, ranks and badges exist, and every screen moves calmly and physically.

**Architecture:** Shared rules live in `SHARED/rules.ts`. The API pays in single SQL statements and never stores totals. The website adds what waits on the phone to the saved account in one function. Motion is CSS first, with `motion/mini` for what CSS cannot do.

**Tech Stack:** React 19, React Router 7 (`BrowserRouter`), Tailwind 3, Dexie, TanStack Query, `motion` 15 (`motion/mini` only), Hono 5, D1, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-29-immersive-motion-design.md`. It wins over this plan.

## Global Constraints

- Change only the files your task owns. If another file must change, say so in your report.
- Import only from `motion/mini`, never `motion` or `motion/react`. Read the installed types in `node_modules/motion` before using it. The main script and style sheet were 141,163 + 8,643 bytes gzipped, and together may grow by at most 20 KB.
- Animate only `transform`, `opacity` and `clip-path`, apart from exceptions already in the code. No endless loops, no fade-in on scroll. No task, link or redirect waits for motion.
- With `prefers-reduced-motion: reduce`, use a short fade or no motion, and no vibration.
- Springs have no bounce, except after a flick or when points land.
- Keyboard focus, screen reader messages, 44 px targets, dark mode, forced colours and 4.5 to 1 contrast all stay as good as they are.
- The website must work with a saved account that lacks the new `/me` fields.
- Follow the code around you: short comments that say why, `orbit-` classes, plain English on screen, no dashes as punctuation in copy.
- Tests first for behaviour. `npm run check` in the package you changed must pass with no new warnings.
- Commit messages: a plain sentence like the existing ones. Never credit Claude, Anthropic or any AI: no `Co-Authored-By`, no "Generated with". Do not push.

## Review Focus

1. The phone was closed overnight: yesterday's `today` must not eat into today's limit (Task 3).
2. A report was accepted but its answer was lost: it is in both `/me` and the outbox, and must count once (Task 3).
3. Two students share a phone: one never sees the other's points, rank scene or dots (Task 3).
4. Two confirmations arrive at once as the second and third: the reporter gets one bonus (Task 2).
5. A page change starts during a page change, or Back is pressed: the right page shows and focus is on its heading (Task 1).

---

### Task 1: Foundation

**Files:**
- Modify: `SHARED/rules.ts`, `API/src/rules.ts` and files importing what moves, `FRONTEND/package.json`, `FRONTEND/package-lock.json`, `FRONTEND/src/index.css`, `src/app/{App,Layout,TabBar,Navbar}.jsx`, `src/ui/Dialog.jsx`, `src/lib/db.js` (its comment), `src/test/fixtures.js`, `src/transit/{VehicleList,StopSightings,Confirmations}.jsx` (the id only), `src/transit/LatestSightings.test.jsx`, the Motion row of `docs/superpowers/specs/2026-12-28-apple-ui-design.md`
- Create: `FRONTEND/src/styles/{shared,arrival,rewards,explore}.css`, `src/ui/{motion,haptics,useReorder}.js` with tests, `src/transit/ConfirmButton.test.jsx`, `src/rewards/{RankScene.jsx,useAccountNotice.js}` (stubs)

**Produces:**
- `SHARED/rules.ts`: `POINTS_PER_REPORT = 10`, `POINTS_PER_CONFIRM = 2`, `BACKED_UP_POINTS = 5`, `BACKED_UP_AT = 2`, `DAILY_POINTS_CAP = 100`, `DAILY_CONFIRM_POINTS = 20`, `DAY_MS`, `MANILA_OFFSET_MS`, `manilaDayStart(ms)`, `RANKS = [{level:1,name:'Pasahero'},{level:2,name:'Suki'},{level:5,name:'Barker'},{level:10,name:'Konduktor'},{level:20,name:'Tsuper'}]`, `BADGES = [{id:'first',need:1},{id:'regular',need:25},{id:'loop',need:8},{id:'early',need:1},{id:'backed',need:5},{id:'eyes',need:25}]`
- `ui/motion.js`: `prefersReducedMotion(): boolean`; `play(element, keyframes, options)`, which returns motion's controls, or null when motion is reduced or the element cannot animate (jsdom)
- `ui/haptics.js`: `buzz(kind: 'tap' | 'rank')`, 10 ms or a short double pulse, silent when unsupported or motion is reduced
- `ui/useReorder.js`: `useReorder(listRef, order: string[])`. Children carry `data-key`. When `order` changes, kept children glide from where they are on screen and new ones slide in. Nothing moves on first render
- `<Confirmations sightingId count isOld />` wherever it is used
- `Layout` mounts `<RankScene />` from `@/rewards/RankScene`, lazily and only for a signed-in student. The stub renders null
- `TabBar` and `Navbar` mark the account link `data-points-target` and show a dot when `useAccountNotice()` from `@/rewards/useAccountNotice` is true, with "New confirmations" for screen readers. The stub returns false
- Page changes run inside a view transition, with `data-direction="forward" | "back"` on `<html>` from the tab order Home, Stops, Report, About, Account. Links in other files need no change
- Fixtures: `student` gains `serverTime`, `today: { points: 0, confirmPoints: 0, lastPaidConfirmAt: null }`, `confirmed: []` and all six `badges`. `oldStudent` is `student` without them

- [ ] **Step 1:** Move and add the shared rules. Run `npm --prefix API run check`. Expected: 125 tests pass.
- [ ] **Step 2:** Split `index.css`: boarding scene and hero shade to `arrival.css`; pill and countdown to `rewards.css`; tour, `.orbit-details`, stops and section 7 (About) to `explore.css`; new shared motion in `shared.css`. Imported at the top of `index.css`, with `@layer` and `theme()` still working. Compare the built CSS before and after: same rules, and no change in the result of the cascade.
- [ ] **Step 3:** Move the confirm tests into `ConfirmButton.test.jsx`, answers now including `points: 2`, and pass `sightingId`.
- [ ] **Step 4:** Tests first, then `motion.js`, `haptics.js` and `useReorder.js`. Assert: reduced motion gives null and no vibration; unsupported vibration does not throw; first render moves nothing.
- [ ] **Step 5:** Page transitions. `<Link viewTransition>` only works with data routers, so check the installed version first, then either move to a data router or wrap the shown location in `document.startViewTransition` with `flushSync`. Only when the first part of the path changes, never for `?open=` or admin tabs. Tests: without support the page changes at once; focus lands on the new `h1`; a second change during the first shows the last page; Back reverses the direction; redirects are not delayed.
- [ ] **Step 6:** Tab bar, header, press and dialog motion from the spec's table. Dialogs rise, and leave the same way with `@starting-style` and `allow-discrete`.
- [ ] **Step 7:** Mounting points, stubs, fixtures, the `db.js` comment naming the keys `awards:<userId>`, `celebrated:<userId>` and `seenConfirmations:<userId>`, and the Motion row, which now links to the new design.
- [ ] **Step 8:** `npm --prefix FRONTEND run check`, then commit in two or three logical commits.

### Task 2: Points API

**Files:**
- Create: `API/migrations/0004_rewards.sql`, `API/test/rewards.test.ts`
- Modify: `API/src/routes/{sightings,me}.ts`, `API/src/routes/admin/users.ts` only if its counts need it, existing API tests whose answers changed

**Consumes:** the shared rules from Task 1. **Produces:** the API described under "Agreement between API and website" in the spec, exactly.

- [ ] **Step 1:** Migration: `ALTER TABLE confirmations ADD COLUMN points INTEGER NOT NULL DEFAULT 0`, the same for `author_points`, and `CREATE INDEX confirmations_user_created ON confirmations (user_id, created_at)`.
- [ ] **Step 2:** Failing tests, each an `it`:
  - a confirmation pays 2, and a repeat answers the same without paying again, also once the sighting is old or hidden
  - a second one within 5 minutes counts for the sighting and pays 0
  - the 11th paid confirmation of a day pays 0
  - at 94 points a report pays 6; at 99 a confirmation pays 1; at 100 both pay 0
  - the reporter gets 5 at the second confirmation, once, also when the second and third arrive together
  - ten confirmations of ten sightings at once by one student pay once
  - hiding takes away report, bonus and confirmers' points in `/me`, and showing restores them, while `today` still includes them
  - confirmations and bonuses count towards the Manila day they were made, reports towards the day seen
  - the leaderboard is unchanged by today's confirmations, including a bonus on yesterday's sighting, and has `points` only on your own row
  - `/me` lists `confirmed`, `recent[].confirmations`, `recent[].bonus` and six badges with `have` never above `need`
  - each badge: just under and just at its need; `early` at 03:59, 04:00, 06:59 and 07:00 Manila; `loop` counts different stops; hidden sightings never count
  - no public answer contains a user id or name
- [ ] **Step 3:** Implement. Points, limits and the bonus are decided inside the one `INSERT … SELECT … ON CONFLICT DO NOTHING RETURNING`. The repeat check comes first, as `findStored` does for reports.
- [ ] **Step 4:** Check with `EXPLAIN QUERY PLAN` that `/me` and confirming never scan all of `sightings` or `confirmations`. Put the plans in the report.
- [ ] **Step 5:** `npm --prefix API run check`, then commit.

### Task 3: Rewards

**Files:**
- Create: `FRONTEND/src/rewards/{useRewards,totals,awards,ranks,badges}.js`, `src/rewards/{Points,LevelCard,Badges}.jsx`, tests beside them
- Modify: the two stubs in `src/rewards/`, `src/reports/*`, `src/account/{useAccount.js,useAccount.test.jsx,savedAccount.js}`, `src/pages/DashboardPage*`, `src/transit/{ConfirmButton,ConfirmButton.test,Confirmations}.jsx`, `src/styles/rewards.css`

**Consumes:** Task 1's helpers and fixtures; the API agreement in the spec, faked with `fakeServer`.

**Produces:** `totals(account, { waiting, awards, now }): { points, level, pointsToNextLevel, today }`, a pure function and the only place that adds optimistic points; `useRewards()`, its hook, null for guests; `rankFor(level): { level, name }`.

How the parts fit:
- An accepted award is saved under `awards:<userId>` as `{ id, kind: 'report' | 'confirm', points, savedAt }`, in the transaction that deletes the outbox entry, so the page and service worker behave alike.
- `refreshAccount` notes when its request started and, in the transaction that saves the account, drops awards with `savedAt` before that.
- An outbox report whose id is in `account.recent` counts as already included.
- `today` from a saved account applies only if `serverTime` is on the current Manila day.
- Missing `today` means 0, missing `badges` hides badges, missing `confirmed` means none.

- [ ] **Step 1:** Failing tests for `totals`: +10 waiting; 6 at 94; 0 at the limit; yesterday's `today` ignored; an accepted report also in the outbox counts once; an award followed by an older `/me` does not dip; old accounts work; level and remaining points across 100.
- [ ] **Step 2:** Implement `totals`, `awards` and the outbox and account changes. Test a send from the service worker path with no refresh: the total holds.
- [ ] **Step 3:** Report pill: "+10", points fly to `[data-points-target]`, Undo reverses, "Daily points reached" at the limit, and `buzz('tap')`. The jeep drives along the button, and the cooldown fills it with `transform`. The flight is decoration, hidden from screen readers; the pill's status text says the points.
- [ ] **Step 4:** Confirm: the count and "+2" at the tap, both back on failure with the current error, "Confirmed" after a reload through `account.confirmed`. "+2" shows only when `today` and `lastPaidConfirmAt` say it will be paid.
- [ ] **Step 5:** My account: rank name, count up, bar from its last seen value, badges with progress and one flip when newly earned, marks for new confirmations, and the leaderboard with rank and level instead of points. Opening the page clears the dot.
- [ ] **Step 6:** Rank scene: a native `<dialog>` with heading and Continue. Opens only when `/me` itself reports a new rank, once, from `celebrated:<userId>`, which starts silently at the current level. Never on `/report`, `/admin`, `/login` or `/signup`: it waits. Tests: once only; not on first run; not for the other student on a shared phone; waits on `/report`; Escape closes it and focus returns.
- [ ] **Step 7:** `npm --prefix FRONTEND run check`, then commit in logical commits.

### Task 4: Arrival

**Files:** Modify `src/account/{BoardingPage,BoardingScene,GoogleSignIn,LoginPage,LoginPage.test,SignInForm,SignedInRedirect,SignupPage,SignupPage.test}.jsx`, `src/pages/HomePage.jsx`, `src/transit/{VehicleList,AgeBadge,RefreshButton}.jsx`, `src/transit/LatestSightings.test.jsx`, `src/styles/arrival.css`

**Consumes:** `play`, `prefersReducedMotion`, `useReorder`.

- [ ] **Step 1:** Home photo in CSS from the existing `hero.webp`. Starting values that worked in the mockup: at 390 px the image is 760 px wide, offset -190 px left and -112 px up, with 172 px above the heading; at 1440 px it is full width, offset -215 px up, with 280 px above. Shade: maroon at 0.55 at the top, clear from 16% to 42%, 0.82 at 62%, solid at 86%. Make it fluid from 320 to 1920 px: never a gap at an edge, the arch centred, the Oblation visible. Measure contrast behind the text: at least 4.5 to 1. At 390 by 844 the first stop name shows without scrolling.
- [ ] **Step 2:** The photo settles once per visit, and moves slower than the page with a scroll-driven animation where supported.
- [ ] **Step 3:** The newest card arrives first on the first visit. `useReorder` for new sightings. The age badge pulses once for a sighting that is new since the last refresh. Test: a refresh with nothing new moves nothing.
- [ ] **Step 4:** Sign-in: photo settles, jeep pulls up as now, and depth follows the mouse only for `(hover: hover) and (min-width: 1024px)` through CSS variables set once per frame. The scene and Home's photo share a `view-transition-name`, so success opens into Home. The redirect is never delayed. Google's own button must never be covered, transformed or inside a moving layer.
- [ ] **Step 5:** `npm --prefix FRONTEND run check`, screenshots at 320, 390, 768, 1280 and 1920 px in light and dark, then commit.

### Task 5: Explore

**Files:** Modify `src/transit/{StopsPage,StopsPage.test,StopSightings}.jsx`, `src/transit/useStopHistory.js`, `src/pages/{AboutPage,AboutPage.test,OrbitScene,TeamCard,PrivacyPage}.jsx`, `src/pages/{spin,team}.js`, `src/tour/*` except `tips.js`, `src/styles/explore.css`

**Consumes:** `play`, `prefersReducedMotion`, `useReorder`.

- [ ] **Step 1:** Stops: opening unfolds, and its sightings follow one after another, at most 6 steps of 40 ms. A stop already open from the address does not animate on load. `useReorder` for the list. Test: `?open=` still works and focus after Show more is unchanged.
- [ ] **Step 2:** About: the story's route line draws with a scroll-driven animation, `transform: scaleY` only, and shows complete where unsupported or motion is reduced.
- [ ] **Step 3:** Tour: ring and tip glide between targets on the same page, follow the target exactly while the page scrolls, and never lag behind a moving target. Existing tour tests pass.
- [ ] **Step 4:** `npm --prefix FRONTEND run check`, then commit.

### Task 6: Words

**Files:** `FRONTEND/src/tour/tips.js` and `Tour.test.jsx` if wording is tested, `src/pages/PrivacyPage.jsx`, `docs/01-how-it-works.md`, `docs/02-tech-stack.md`

- [ ] **Step 1:** The points tip and "Points" in the docs give the three awards, both limits, ranks and badges. Privacy says the leaderboard shows level and rank, and that points for confirmations are stored. The docs' tables name the new places to change rules, the migration and `src/rewards`.
- [ ] **Step 2:** Run the website check, then commit.

### Task 7: Whole-branch review

- [ ] **Step 1:** A fresh reviewer reads the whole diff against the spec.
- [ ] **Step 2:** A fresh tester uses the running app as in the spec's "How it will be checked", with two students and an admin on local data only.
- [ ] **Step 3:** Fix, check again, measure size, push, and open the pull request to `main`.

## Order

Task 1 alone. Tasks 2 to 5 together, each in its own worktree from Task 1's last commit, merged one at a time with checks after each. Then 6 and 7.
