# CampusOrbit: how it works

This is the plain-language version: what the app does and how its parts fit together. For frameworks, files, and endpoints, read [02-tech-stack.md](02-tech-stack.md).

## The idea

Students at UP Mindanao can't tell whether a campus jeep has just passed or is about to arrive. CampusOrbit lets them tell each other. Someone who sees a vehicle reports where it is, and everyone else can look up where it was last seen.

There is no GPS. Every position in the app is a sighting typed in by a person, so the data is only as fresh as the last report.

## The main concepts

| Concept | Meaning |
|---|---|
| **Ping** | One sighting: this vehicle, at this stop, at this time, with an optional note such as "full" |
| **Vehicle** (or "unit") | A registered jeep or tricycle, with a plate number and a body number |
| **Ikot / Toda** | The two vehicle types: *ikot* jeeps and *toda* tricycles |
| **Location** | A named stop, such as CSM, Kalimudan, or Mintal. It has no map coordinates |
| **Points and level** | The reward for pinging |
| **Cooldown** | The wait between pings, which limits spam |

The interface uses space-themed wording for the same things: a "transmission" is a ping, and the "Command Center" is the user's dashboard.

## Who uses it

| Person | What they can do |
|---|---|
| **Guest** | Browse vehicles, their last known stops, and recent pings |
| **Passenger** | Everything a guest can, plus send pings, earn points, and see a personal dashboard |
| **Driver** | Exists as a label and is counted in the statistics. Has no features of its own |
| **Admin** | Manage vehicles, locations, users, and pings in a separate admin site |

Everyone who signs up becomes a passenger. Only an admin can change a role.

## The core loop

```mermaid
flowchart TD
    A[Student sees a jeep] --> B[Sends a ping]
    B --> C{Cooldown over?}
    C -- No --> D[Told to wait]
    C -- Yes --> E[Sighting saved]
    E --> F[Student earns points]
    E --> G[Others see last stop]
```

1. The student picks a vehicle and a stop, and can add a note.
2. The system checks that they are logged in and haven't pinged too recently.
3. The sighting is saved and the student gets 10 points.
4. The vehicle's "last seen" stop becomes the one just reported.

A vehicle's position isn't stored on the vehicle. The app works it out each time by finding that vehicle's newest ping.

### Points and levels

Each ping earns 10 points, and every 100 points is a new level. A new user starts at level 1 and reaches level 2 after 10 pings. The admin site shows a top-10 leaderboard.

## The three parts

```mermaid
flowchart TD
    U[Students] --> W[Student website]
    AD[Admins] --> P[Admin site]
    W --> S[Server]
    P --> S
    S --> DB[(Database)]
```

- **The student website** is what students see. It stores no transport data and asks the server for everything.
- **The server** holds the rules: who can log in, who can ping, and how points work.
- **The admin site** is part of the server and has its own login.

## The student website, page by page

| Page | Purpose |
|---|---|
| **Home** | Recent sightings, a quick ping form, a summary of your progress, and campus statistics. Refreshes every 30 seconds |
| **Units** | All vehicles, split into jeeps and tricycles, with last stop, note, time, and status. "Details" shows the last five sightings |
| **Ping Now** | The full ping form |
| **Dashboard** | Your level, points, and ten most recent pings |
| **About** | The project's story and team |
| **Login / Sign up** | Account access. Sign up asks for an `@up.edu.ph` address |

Only Home refreshes itself. Other pages load their data once, when opened.

A vehicle's "Active" status is a switch set by an admin. It doesn't reflect whether anyone has seen the vehicle lately.

## What works today

The design above is what the code is meant to do. The current version doesn't fully get there:

- **Sending a ping fails.** The server never fills in the vehicle type that the database requires. This is the app's central feature.
- **On a Linux server, the list of recent pings fails too**, because of a folder-name mismatch.
- **Signing up doesn't log you in.** The new account works, but you must then log in by hand.
- **Guests don't see the home page statistics**, because the server only gives them to logged-in users.
- **The website's own admin pages are mock-ups** showing sample data, and anyone can open them. The separate admin site is the real one.
- **Some things on screen aren't built:** Google sign-in, password recovery, "remember username", and the claim that pings expire after 30 minutes.

Causes and fixes are in [Known issues](02-tech-stack.md#known-issues).
