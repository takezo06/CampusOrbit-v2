# How CampusOrbit works

CampusOrbit answers one question: **where was the jeep last seen?** There is no GPS yet. Students who see a jeep report it, and everyone else sees the latest report and how old it is.

## Learning the app

New students can try the app before they join. **Sign up** and a small card on Home both start a tour of four tips on the real pages: where a jeep was last seen, how old that is, the Stops page, and reporting. It ends with a practice report on the real form, which is never saved or sent.

- The tour can be skipped from any tip. The phone remembers that it was finished, skipped or dismissed.
- The **?** button on every page except Admin explains that page.
- After signing in, students with no reports yet land on Home, and everyone else on My account. Anyone who came from Report goes back there.

The words are in `FRONTEND/src/tour/tips.js`. A tip points at whatever has the matching `data-tour` in the page.

## Reporting a sighting

1. Sign up or sign in with a UP Google account (`@up.edu.ph`). Both use the same button.
2. Choose the vehicle and the stop, and add a note such as "full" if it helps.
3. The report is saved on the phone first. For 8 seconds you can tap **Undo**, then it is sent.

With no signal, the report waits on the phone and goes out when the connection returns. It keeps the time the jeep was seen, so a late report never replaces a newer one. Reports more than 24 hours old are refused.

On Android, waiting reports can often be sent even after the app is closed. On iPhones, they are sent the next time the app is open with signal.

## What works without signal

| Works offline | Needs a connection |
|---|---|
| Opening the app after the first visit | New sightings |
| The last downloaded sightings, with their age | Signing in or out |
| The 5 latest sightings at each stop | Confirming a sighting, and older sightings at a stop |
| Fares between stops | Changing fares |
| Names and averages of drivers | Reviews, and rating a driver |
| Saving a report, and the tour | The leaderboard and admin pages |

Open the app on Wi-Fi before heading out, so the phone has recent sightings.

## Can a sighting be trusted?

- Every sighting shows its age. After 30 minutes it is marked **Old sighting**.
- Other signed-in students can tap **I see it too** within 30 minutes.
- Admins can hide false reports and suspend accounts.
- Each student can report once every 5 minutes. At most 10 reports in 24 hours can arrive late, which means more than 5 minutes after the jeep was seen.

## Points

| What a student does | Points | Limit |
|---|---|---|
| Reports a jeep | 10 | One report every 5 minutes |
| Confirms someone else's sighting | 2 | Paid once every 5 minutes, up to 20 a day |
| Has a sighting confirmed by 2 students | 5 | Once for each sighting |

Together these earn at most 100 points a day. A confirmation that earns nothing still counts for the sighting. Points show at the tap, and are corrected if the server disagrees. Hiding a false report takes back its points, and those of everyone who confirmed it.

Every 100 points is a level, and some levels bring a new rank:

| From level | 1 | 2 | 5 | 10 | 20 |
|---|---|---|---|---|---|
| Rank | Pasahero | Suki | Barker | Konduktor | Tsuper |

My account also shows six badges, for things such as a first report, reports from 8 different stops, and a report seen from 4 to 7 in the morning. It marks which of a student's own sightings others confirmed. It says how many students did, never who.

The leaderboard is only for signed-in students. It shows first names, last initials, levels and ranks. Students see only their own points there, because the points of others could give away who reported what. It is updated once a day, at midnight, so nobody can tell from it who has just reported.

## Stops

The Stops page lists every stop, with the most recently visited first. Open a stop to see its 5 latest sightings, however old: plate and body number, when the jeep was seen, the note and how many students confirmed it. **Show more** loads older ones. The page never says who reported a sighting, and it is only for reading: confirming is on Home.

## Fares

The top of the Stops page answers what a ride costs: choose two stops to see the fare. A fare is the same in both directions.

There is one regular fare, and any pair of stops can have its own price. Admins change both under **Stops**, in the fare matrix. When prices go up, change the regular fare once, and every pair without its own price follows. Pairs with their own price stay the same until they are changed too. A new stop starts with the regular fare.

Fares are whole pesos, from 1 to 1000. The app only shows them: it takes no payments and knows no discounts.

## Drivers

Home lists who drives each jeep. A driver has a nickname, a jeep and, if they want one, a photo. Drivers without a photo all get the same drawing. **Add a driver only after they agree to it in person.**

A driver's page shows where their jeep was last seen, their average, and every review. A signed-in student can rate each driver once, with 1 to 5 stars, a few tags such as "Safe driver", and a comment, and can change it later. Rating earns no points, because that would reward rating strangers. The app cannot check that a student took the ride.

Reviews show the month but never who wrote them. Admins can see who did, and can hide a review. It then no longer counts in the average.

Ratings belong to the driver, not the jeep. When a jeep gets a new driver, or a driver no longer wants to be listed, the old driver is deleted with their photo and ratings.

## Admins

Admins can add vehicles and stops, switch them on or off, change fares, hide sightings and reviews, and suspend students. Drivers are added, changed and removed under **Vehicles**. Vehicles and stops are switched off, never deleted, so past sightings stay intact.

## Privacy and legal pages

The Privacy Policy, Cookie Policy and Terms of Use are linked in the footer. The Terms and the Privacy Policy are also linked below the sign-in button. They describe what the code really does, so a change to what is stored needs a change there too. The words are in `FRONTEND/src/legal/`.

**Delete my account**, at the end of My account, erases a student's name, email, Google ID, notes and ratings of drivers, signs them out everywhere and clears their data from that phone. Their past sightings and confirmations stay without a name, so nobody else's sightings or points change. Ratings go, because a new account could otherwise rate the same driver again. Signing in again starts a new account.

## Not built yet

- **Live tracking** with ESP32 devices. The database already has room for it.
- **Tricycles.** They are supported but switched off for the ikot pilot.
