# Fares between stops

Status: approved.

## Why

Fares change with price hikes, so an admin must be able to change them without a developer. Students should be able to see what a ride costs.

Today every ride is ₱10, except Sports Complex to Mintal, which is ₱15.

## What was decided

- A fare is the same in both directions.
- There is one regular fare, set once. Pairs of stops without their own price follow it.
- Fares are whole pesos.
- Admins see and edit a fare matrix on the admin Stops page.
- Students see fares on the public Stops page by picking two stops.

## Approaches

For students:

- **A. Pick two stops (chosen).** Fits any phone and stays clear with many special fares, but shows one fare at a time.
- **B. The full matrix, read-only.** Shows everything, but scrolls sideways on phones and is mostly the same number.
- **C. A short summary.** Quickest to read, but gets long when many pairs have their own price.

For storage, only the regular fare and the special prices are stored. Storing all 28 pairs would mean filling in new pairs whenever a stop is added, and changing every pair on a price hike.

## Admin Stops page

A Fares section above the list of stops:

- A "Regular fare" box with a Save button.
- The matrix, with the stops that are switched on, in route order, down the side and across the top. Special prices stand out by more than color. A stop paired with itself shows a dash.
- Pressing a fare opens a dialog for that pair, with "Save price" and, if it has its own price, "Use regular fare". Both directions change together.
- On phones the matrix scrolls sideways inside its own box, and the column of stop names stays in view.

Changing the regular fare leaves special prices alone, even one that equals the regular fare. Switching a stop off hides its fares and keeps its special prices for when it is switched on again.

## Public Stops page

A Fares card above the list of stops, with From and To menus and the fare below them. Nothing is chosen at first. Choosing the same stop twice asks for two different stops. The result is announced to screen readers. The card is left out when fewer than two stops are switched on.

Fares are saved on the phone with the stops, so they work offline. A phone whose saved copy is from before this update has no fares yet: the card asks the student to connect once, and never guesses a price.

## API and data

- Migration `0007_fares.sql` adds the regular fare (one row, ₱10) and the special fares (one row for each pair, lower stop id first, so a pair cannot have two prices). It adds ₱15 for Sports Complex and Mintal.
- `GET /transit` also returns `fares: { regular, special: [{ stopIds: [a, b], pesos }] }`.
- Under `/admin/fares`, for admins only: read the fares, set the regular fare, set a pair's price, and clear a pair's price.
- A fare is a whole number from 1 to 1000. The website and API share this limit in `SHARED/rules.ts`, and the database checks it too. Unknown stops and a stop paired with itself are refused.

## Not included

Student or senior discounts, different fares for each direction or type of vehicle, a history of past fares, scheduled price changes, and payments.

## Tests and docs

API tests cover the starting fares, both directions, limits, clearing a price, and refusing anyone who is not an admin. Website tests cover the matrix, editing, the student card, and a saved copy without fares. `docs/01-how-it-works.md` gets a short part on fares.

## Left to the builder

Exact wording, styling with the existing `orbit-` classes, and how the files are split.
