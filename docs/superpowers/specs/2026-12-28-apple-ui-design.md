# CampusOrbit: Apple-style redesign

Every CampusOrbit screen, including admin, moves to one shared set of colours, spacing, corners and controls. Students on phones come first: the latest sightings appear as soon as the app opens, and reporting a jeep takes three taps.

**It is done when** every screen uses the shared styles, every task can be finished with the keyboard alone, light and dark both read clearly, and all existing checks pass.

**It does not change** the API, database, offline behaviour, points or team bios. Nothing is merged or deployed.

## The look

| Part | Rule |
|---|---|
| Maroon | Main buttons, selected items, the photo banner, the footer and the team posters on About. Everything else is white or grey. |
| Green | Only for a fresh sighting or a confirmation |
| Spacing | 4, 8, 12, 16, 24, 32 and 48 px |
| Corners | 12 px for controls, 20 px for cards, fully round for small icons and badges |
| Text | Each device's own font, with one style each for page titles, section titles, card titles and body text |
| Buttons | Main, secondary and quiet. All are at least 44 px tall. |
| Header and tab bar | Translucent, or solid when the device asks for less transparency |
| Motion | Short press and pop-up movement only. Reduced to simple fades when the device asks for less motion. Exceptions, added on 2026-12-29: the spinning planet on About and the jeep that drives across the footer when it is scrolled into view. The team posters also lift a little under a mouse. All stay still when the device asks for less motion. |

| Colour | Light | Dark |
|---|---|---|
| Page | #F5F5F7 | #000000 |
| Card | #FFFFFF | #1C1C1E |
| Text | #1D1D1F | #F5F5F7 |
| Quiet text | #66666B | #A1A1A6 |
| Button fill | #840000 | #A31515 |
| Maroon text and icons | #840000 | #FF8A80 |
| Fresh sighting | #1B6B2C | #6FD08C |

Dark mode needs the lighter red because `#840000` text is hard to read on black.

## Key decisions

**Rebuild the shared styles, then update each screen.** This adds no packages and fits the current code. A component and animation library would make the download bigger on weak signal. Changing only the CSS could not fix navigation, the report form or keyboard focus.

- **Navigation:** phones get a bottom tab bar with Home, Vehicles, Report and Account. Desktop keeps links at the top.
- **Theme:** the header button starts from the device setting, then remembers the student's choice. A small `public/theme.js` applies it before the page draws, because the security policy in `public/_headers` blocks inline scripts.
- **Report choices:** built from standard radio buttons, so arrow keys and screen readers work without extra code. With one active vehicle, it stays preselected.
- **Confirmations:** Suspend and Sign out with unsent reports use one pop-up built on the browser's own `<dialog>`.
- **Page changes:** focus moves to the new page's heading, and each page gets its own browser title.

## Who does what

Atlas works first. Nova, Milo, Remy and Vera then work at the same time, and no file belongs to two of them. Iris checks the result.

| Agent | Job | Files, all in FRONTEND |
|---|---|---|
| Atlas | Shared styles, buttons, fields, choices, pop-up and theme | src/index.css, tailwind.config.js, index.html, public/theme.js, package.json, src/app/main.jsx, src/ui/, src/test/ |
| Nova | Header, tab bar, footer, status and update messages | src/app/ except main.jsx |
| Milo | Home, Vehicles, About and Privacy | src/transit/ and those pages in src/pages/ |
| Remy | Report, Sign in and My account | src/reports/, src/account/ and src/pages/DashboardPage* |
| Vera | Every admin screen | src/admin/ |
| Iris | Review in a real browser | None, reports problems only |

The main session writes each agent's instructions, combines the work, fixes what Iris finds and makes the commits.

## Steps

1. Create the local branch `redesign/apple-ui` from `refactor/untangle`.
2. **Atlas** adds the shared styles and parts, and removes the unused Plus Jakarta Sans package. The current tests must still pass before anyone else starts.
3. **Nova, Milo, Remy and Vera** update their screens using only those shared parts. Each updates tests only where the design changes on purpose, such as the menu becoming tabs.
4. The main session combines the work and runs `npm run check`.
5. **Iris** reviews the running app against the Web Interface Guidelines.
6. The main session fixes the findings and runs every check again.

## Risks

- **Tab bar covering content:** pages, focused controls and the update message need space above it, including on phones with a home bar.
- **Offline app:** the saved copy must include `theme.js`, or the wrong theme could flash.
- **Maroon in dark mode:** every text and button colour pair must meet a 4.5 to 1 contrast ratio.

## How it will be checked

- `npm run check` covers the API and website.
- Iris opens every page at 360 px and 1280 px wide, in light and dark.
- Using only the keyboard, Iris signs in, reports a sighting, confirms one, switches theme and signs out. As an admin, Iris edits a stop, then suspends and restores a user.
- Offline, Iris saves a report, reconnects and checks that it was sent.

The review uses a test student and sample sightings in the local database only.

## Approval

Approved on 2026-12-28, including local test data and removal of the Plus Jakarta Sans package. Each task gets its own commit, and the finished branch goes up as a pull request. Nothing is merged or deployed.
