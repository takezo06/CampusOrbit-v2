# CampusOrbit: motion and rewards

CampusOrbit runs on what students report, so reporting and confirming should feel good and visibly count. Every screen gets motion that answers the student's touch or shows a real change. The points system grows to reward confirming, being right and variety, not only volume.

**It is done when** a student sees points land the moment they tap, confirming earns points, ranks and badges can be reached, every screen moves as described below, and `npm run check` passes.

**Not in scope:** sound, streaks, countdown pressure, random rewards, push notifications, a live leaderboard, a Home photo that changes with sightings, confirming without signal, and admin tools for points.

**It fails if** motion makes a student wait, the app shows points it then quietly takes away, points reward false reports, or anything new tells one student what another did.

## What was decided

| Question | Decision |
|---|---|
| Where | Every screen. Admin and Privacy get only the shared press, page and dialog motion |
| Feel | Calm and physical everywhere, cinematic for sign-in, Home's arrival and a new rank. The jeep is the playful character |
| Screens | Phones first. Wide screens get more depth, not just more space |
| Rewards | Points for confirming, ranks and badges |
| Feedback | Optimistic: shown at the tap, corrected if the server disagrees |
| Home photo | Cropped to the building and the Oblation. No sky, few trees |
| Vibration | Yes, light, where supported. No sound |
| Libraries | Allowed where they make the work simpler, faster or easier |
| Delivery | One commit and push per task, one pull request to `main` |

## Approaches

1. **CSS, the browser's own page transitions, and Motion's `mini` version (picked).** `mini` adds 3.7 KB compressed. It fits the current code, and `spin.js` already shows the hand-made spring for dragging.
2. **The full Motion library.** Simplest to write, but it adds 33 to 39 KB to a 141 KB script on weak signal, mostly for features this design does not use.
3. **CSS only.** Smallest, but counting numbers and flying points become awkward.

Budget: the main script and style sheet together grow by at most 20 KB compressed. The rank scene is a separate file, loaded only when needed and kept for offline use.

## Points

| Action | Points | Rule |
|---|---|---|
| Report | 10 | As today: once every 5 minutes |
| Confirm someone's sighting | 2 | At most 20 a day. A confirmation within 5 minutes of the student's last paid one still counts for the sighting but earns 0 |
| Own sighting is backed up | 5 | Once per sighting, when a second student confirms it |

- All three share the limit of 100 a day in Manila time. The last award is cut to what is left, for example 4 of 10. Reports count towards the day the jeep was seen, as now, and confirmations and bonuses towards the day they were made. Awards on hidden sightings still use up the limit, as now.
- Hiding a false report removes the reporter's points, the bonus and the points of everyone who confirmed it. Showing it again restores them.
- Confirmations made before this change earn 0.
- A repeated confirmation returns the first answer and never pays twice. That check comes before the ones for age and hiding, as it already does for reports. Limits and insert stay in one statement, so simultaneous requests cannot both pass.
- The leaderboard adds the new points, but only those from before today. A bonus counts from the time of the confirmation, not of the sighting. Otherwise a sighting reported before midnight and backed up after it would show who reported it.
- The leaderboard shows each student's level and rank name, not their points, except the student's own. Awards of 10, 5 and 2 would otherwise let someone compare two days and work out who reported or confirmed what.
- No rule may depend on *who* reported a sighting, because a student could then work out that two sightings share a reporter.

**Remaining risks, accepted for the pilot:**

- Three friends can report and confirm a jeep that was not there.
- A student can confirm without having seen the jeep. The server cannot tell, because the app does not ask for location. At one paid confirmation every 5 minutes and 20 points a day, this earns little.
- Hiding a report changes the leaderboard at once, as now. A student near the edge of a level or a place could be seen to drop.

The daily limit stops all of this earning more than honest reporting, and hiding the report takes everything back.

### Ranks

A level is still 100 points. Ranks are names for levels and are never lost except when points are.

| From level | 1 | 2 | 5 | 10 | 20 |
|---|---|---|---|---|---|
| Rank | Pasahero | Suki | Barker | Konduktor | Tsuper |

### Badges

Worked out from stored data on every read, so there is no badge table. Hidden sightings never count.

| Id | Name | Earned by |
|---|---|---|
| `first` | First sighting | 1 report |
| `regular` | Campus regular | 25 reports |
| `loop` | Full loop | Reports from 8 different stops |
| `early` | Early ride | A report seen from 04:00 up to 07:00 Manila time |
| `backed` | Backed up | 5 own sightings each confirmed by 2 or more students |
| `eyes` | Good eye | 25 confirmations that earned points |

## Agreement between API and website

`SHARED/rules.ts` gains `POINTS_PER_REPORT`, `POINTS_PER_CONFIRM`, `BACKED_UP_POINTS`, `BACKED_UP_AT` (2), `DAILY_POINTS_CAP`, `DAILY_CONFIRM_POINTS`, `MANILA_OFFSET_MS`, `DAY_MS`, `manilaDayStart`, `RANKS` as `[{ level, name }]` and `BADGES` as `[{ id, need }]`. Anything of these now in `API/src/rules.ts` moves.

**Migration `0004_rewards.sql`** adds to `confirmations`: `points` and `author_points`, both whole numbers defaulting to 0, and an index on `(user_id, created_at)`. The confirmation that triggers a bonus holds it in `author_points`, which gives the bonus its own time. Totals are still added up, never stored.

**`POST /sightings/:id/confirm`** answers `{ confirmations, points }`.

**`GET /me`** keeps every field and adds:

- `today: { points, confirmPoints, lastPaidConfirmAt }`, with `lastPaidConfirmAt` null if none, and `serverTime`
- `confirmed`: ids of the sightings this student confirmed that are not old yet, so "I see it too" stays "Confirmed" after a reload
- `badges: [{ id, have, need }]`, always all six, `have` never above `need`
- on each item of `recent`: `confirmations` and `bonus`. `points` there stays the report's own points

`today` includes awards on hidden sightings, so the phone's promise matches what the server pays.

**`GET /leaderboard`** gives `{ rank, name, level, isYou }` for each student, plus `points` only where `isYou`.

Accounts already saved on phones lack these fields, so the website must work without them until the next refresh.

## Optimistic rewards

- **What is shown:** the saved account plus what waits in the outbox, worked out with the shared rules. One function does this for every screen, so the numbers always agree.
- **Report:** at the tap the pill shows "+10", the points fly to the account link and the bar fills. **Undo** plays it backwards. At the daily limit the pill says "Daily points reached" and no points fly.
- **Without signal:** the same, with "It will be sent when you have signal."
- **Refused by the server:** the total steps back. The status bar and My account give the reason, as today. The pill has gone by then and does not reopen.
- **Confirm:** the count rises and "+2" appears at once. A failure puts both back and shows the current error. If the server pays a different amount, the total moves to that amount without a message.
- **No double counting:** when a sent report leaves the outbox, the total must not dip or jump while `/me` refreshes. The award is saved on the phone in the same transaction that removes the report, by the page or the service worker, whichever sent it. It is dropped once a `/me` request that started after that has been saved. Paid confirmations work the same way.
- **New rank:** the full-screen scene waits until the server has accepted the points, because it cannot be taken back gracefully. A new level without a new rank only flashes the bar. The phone remembers the highest level celebrated for each student, starting from the level they have when the update arrives. The scene never opens over a form being filled in; it waits for the next page.
- **Confirmed by others:** when a refresh shows new confirmations on the student's recent sightings, My account's link gets a dot, and the page marks those sightings with "Backed up +5" or the new count. It says how many, never who.

## Motion

House rules, which replace the Motion row in the [Apple-style design](2026-12-28-apple-ui-design.md):

- Motion answers a touch or shows a real change. No loops while the student is reading, and nothing fades in only because it was scrolled to.
- Feedback starts on press. No task, link or redirect waits for motion. One exception, added on 2026-12-31: the first time each main page is opened, its skeleton shows for at least 0.6 seconds.
- Springs without bounce by default. A little bounce only after a flick or when points land.
- Only `transform`, `opacity` and `clip-path` move. Exceptions already in the code stay.
- Everything can be interrupted and starts from where it is on screen.
- With reduced motion, things change with a short fade or at once. Vibration is also off.

| Screen | Motion |
|---|---|
| Between pages | The old page gives way to the new one with a short slide in the direction of the tab, using the browser's view transitions. Older browsers switch at once. Focus still moves to the heading |
| Tab bar and header | The marker slides, icons fill with a small spring, and Report presses in |
| Sign in and Sign up | On arrival the photo settles from slightly closer while the jeep pulls up. On wide screens the photo, road and jeep move by small different amounts with the mouse. On success the scene opens into the next page; the redirect is not delayed |
| Home | The photo settles once per visit and moves slower than the page while scrolling. The newest card arrives first. A sighting that is new since the last refresh slides in, others move aside, and its age badge pulses once |
| Report | Choices press in and their mark draws itself. The jeep drives off along the button when it is sent. Cooldown fills the button |
| My account | Numbers count up, the bar fills from its last seen value, and badges show progress. A badge flips in once when earned |
| New rank | Full screen: the campus photo, the road, the jeep driving in and the new name. Any tap, key or Escape closes it. It is a dialog, with a heading and a Continue button |
| Stops | Opening a stop unfolds it and its sightings follow one after another. The list reorders smoothly |
| About | The team planet stays. The story's route line draws as it is scrolled |
| Tour | The ring and tip glide to the next target |
| Dialogs, messages | Rise from where they were asked for and leave the same way |

**Vibration:** 10 ms when a report is saved or a confirmation made, and a short double pulse on a new rank.

## Home photo

Position the existing file in CSS; no new image. The arch, the wings of the building and the Oblation fill the clear part of the frame, and the photo starts just above the roof. The heading moves below them onto the maroon. Mocked up at 390 px and 1440 px: the photo area becomes about 75 px taller on phones and 135 px on computers. At 390 by 844 px the newest card's stop name must still show without scrolling. The heading keeps a contrast of at least 4.5 to 1 against what is behind it. The sign-in scene keeps its own position.

## Who does what

Foundation goes first and alone. The next four then work at the same time, each in its own worktree, and **no file belongs to two of them**. A needed change in someone else's file is reported, not made.

| Agent | Job | Owns |
|---|---|---|
| Foundation | Shared rules, one style file per area imported by `index.css`, motion and vibration helpers, page transitions, mounting points and test data, the updated Motion rule. Also passes the sighting's id to `Confirmations` wherever it is used, and moves the confirm tests to `ConfirmButton.test.jsx` | `SHARED/`, `API/src/rules.ts` and its imports, `FRONTEND/package*.json`, `src/index.css`, `tailwind.config.js`, `src/styles/shared.css`, `src/ui/`, `src/lib/`, `src/test/`, `src/app/`, the Apple-style design, and that one change in `src/transit/` |
| Points | Migration, points, badges, `/me`, leaderboard | `API/` after Foundation |
| Rewards | Optimistic totals, report, confirm, account, ranks, badges | `src/reports/`, `src/rewards/` (new), `src/pages/DashboardPage*`, `src/account/useAccount*`, `src/account/savedAccount.js`, `src/transit/ConfirmButton*`, `src/transit/Confirmations.jsx`, `src/styles/rewards.css` |
| Arrival | Sign-in, sign-up, Home and its photo | `src/account/` except `useAccount*` and `savedAccount.js`, `src/pages/HomePage.jsx`, `src/transit/VehicleList.jsx`, `AgeBadge.jsx`, `RefreshButton.jsx`, `LatestSightings.test.jsx`, `src/styles/arrival.css` |
| Explore | Stops, About, tour | `src/transit/StopsPage*`, `StopSightings.jsx`, `useStopHistory.js`, the About files in `src/pages/`, `src/tour/`, `src/styles/explore.css` |
| Review | Finds problems, changes nothing | None |

The main session owns everything unlisted, including `docs/`. It writes each agent's instructions, reads every diff, combines the work, fixes findings, and makes the commits and pushes.

## Order

1. Foundation, then every check.
2. Points, Rewards, Arrival and Explore together. Rewards works against the agreement above with a fake server.
3. Combine one at a time, with checks after each.
4. Update the help tips, Privacy and `docs/` with the new point rules.
5. Review in a real browser, fix, and check again.
6. Pull request to `main`. Nothing is merged or deployed. On release the migration runs before the new Worker, which `npm run deploy` already does.

## How it will be checked

- **API tests:** each award, both confirm limits, the shared daily limit with a cut award, simultaneous confirmations, repeats, hiding and showing, midnight, every badge, a leaderboard that does not change today, and one that never shows another student's points.
- **Website tests:** instant points for report and confirm, Undo, refusal, no signal, no dip while refreshing or after a background send, "Confirmed" after a reload, the rank scene once only, and an account saved before the update.
- **Real browser** at 360, 390, 768, 1280 and 1920 px, in light and dark, by keyboard, and with reduced motion. On a slowed-down processor, scrolling Home and sending a report must show no long freezes.
- **Size:** the build is compared with the budget above.
- **Not possible here:** vibration and smoothness on a real phone. These need a student's phone before release.
