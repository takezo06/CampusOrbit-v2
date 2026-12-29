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
| Saving a report, and the tour | The leaderboard and admin pages |

Open the app on Wi-Fi before heading out, so the phone has recent sightings.

## Can a sighting be trusted?

- Every sighting shows its age. After 30 minutes it is marked **Old sighting**.
- Other signed-in students can tap **I see it too** within 30 minutes.
- Admins can hide false reports and suspend accounts.
- Each student can report once every 5 minutes. At most 10 reports in 24 hours can arrive late, which means more than 5 minutes after the jeep was seen.

## Points

Each report earns 10 points, up to 100 a day. Every 100 points is a level. Hidden reports lose their points. The leaderboard is only for signed-in students and shows first names and last initials. It is updated once a day, at midnight, so nobody can tell from it who has just reported.

## Stops

The Stops page lists every stop, with the most recently visited first. Open a stop to see its 5 latest sightings, however old: plate and body number, when the jeep was seen, the note and how many students confirmed it. **Show more** loads older ones. The page never says who reported a sighting, and it is only for reading: confirming is on Home.

## Admins

Admins can add vehicles and stops, switch them on or off, hide sightings and suspend students. Vehicles and stops are switched off, never deleted, so past sightings stay intact.

## Not built yet

- **Live tracking** with ESP32 devices. The database already has room for it.
- **Tricycles.** They are supported but switched off for the ikot pilot.
