# Driver profiles and ratings: design

Students can see who drives each jeep, open a page about them, and rate them. Agreed with the project owner on 31 December 2026.

## What it does

- **A driver** is a nickname, an optional photo, and the jeep they drive. Nothing else about them is stored: no full name, phone number or licence. Each jeep has at most one driver. A driver is added only after they agree in person.
- **Home** shows a Drivers section between the jeep cards and "How it works", names first. Each jeep card also names its driver under the stop. The stop stays the headline.
- **The driver page** (`/drivers/:id`) shows the photo large, the nickname, the jeep, where it was last seen, the average, how many gave each number of stars, how often each tag was chosen, and every review, newest first. One column on phones. On bigger screens the driver's card stays in place while the reviews scroll.
- **A rating** is 1 to 5 stars, any of five tags, and a comment of up to 200 characters. Only the stars are required. Each signed-in student has one rating per driver and can change it. It earns no points, because points would reward rating strangers.
- **The average** shows from the first rating, always with how many ratings it comes from. Before that: "No ratings yet".
- **Everyone** can read reviews, also without an account. They never say who wrote them, and show only the month, because an exact time could tell a driver which passenger it was.
- **Admins** manage drivers in Admin, Vehicles, where the nickname comes first and the plate below. They see who wrote each review in Admin, Reviews, and can hide it. A hidden review leaves the page, the average and the counts. Changing it does not bring it back.
- **Ratings belong to the driver, not to the jeep.** A new driver starts with none. Changing or removing a driver deletes the old one with their photo and ratings, after a warning, so that nothing is kept about someone who has left or no longer agrees.
- **Photos** are cropped to a square and shrunk to 640 pixels on the admin's device, saved as WebP, and stored in D1. This also drops the place and time a camera writes into a photo. A browser that cannot make WebP sends JPEG. Drivers without a photo all get the same drawing.
- **Without signal**, Home still shows names and averages. The driver page shows those and says that reviews need a connection. Rating needs a connection and is not saved for later.
- **Deleting an account** deletes the student's ratings. If the stars stayed, a student could rate the same driver again and again with new accounts.

## Agreement between API and website

Shared constants are in `SHARED/rules.ts`: `NICKNAME_MAX`, `MAX_STARS`, `COMMENT_MAX`, `DRIVER_TAGS`, `DRIVER_PHOTO_SIZE`, `DRIVER_PHOTO_MAX_BYTES`.

```ts
type Driver = {
  id: number; nickname: string;
  photoUrl: string | null;   // '/api/drivers/3/photo?v=2'. v changes with the photo
  average: number | null;    // One decimal. null without ratings
  ratingCount: number;       // Without hidden ratings
};
type OwnRating = { id: string; stars: number; tags: TagId[]; comment: string; hidden: boolean };
type Review = { id: string; stars: number; tags: TagId[]; comment: string; month: string }; // '2026-12', in Manila
type AdminReview = {
  id: string; nickname: string; plateNumber: string; stars: number; tags: TagId[]; comment: string;
  updatedAt: number; hidden: boolean; userName: string; userEmail: string;
};
```

| Route | Who | Answer |
|---|---|---|
| `GET /api/transit` | Everyone | As before. Each vehicle also has `driver: Driver \| null` |
| `GET /api/drivers/:id` | Everyone | `{ driver: Driver, vehicle: { id, plateNumber, bodyNumber }, stars: [{ stars, count }] (always five, from 5 to 1), tags: [{ id, count }] (only chosen ones, most first), mine: OwnRating \| null }` |
| `GET /api/drivers/:id/reviews?before=<review id>` | Everyone | `{ reviews: Review[], nextBefore: string \| null }`, last changed first, 20 at a time |
| `GET /api/drivers/:id/photo` | Everyone | The picture. 404 without one |
| `PUT /api/drivers/:id/rating` | Signed in | Body `{ stars, tags?, comment? }`. Answers `{ mine: OwnRating }` |
| `GET /api/admin/drivers` | Admins | `{ drivers: (Driver & { vehicleId })[] }`, also of vehicles that are switched off |
| `POST /api/admin/drivers` | Admins | Body `{ vehicleId, nickname, photo?, replaces? }`. 201 with the driver. `replaces` is the id of the driver being changed, who is deleted in the same step. 409 `ALREADY_EXISTS` when the jeep has another driver, 422 `UNKNOWN_VEHICLE` |
| `PATCH /api/admin/drivers/:id` | Admins | Body `{ nickname?, photo? }`, at least one. `photo: null` removes the photo. Answers the driver |
| `DELETE /api/admin/drivers/:id` | Admins | `{ ok: true }`. Deletes the driver, photo and ratings |
| `GET /api/admin/reviews?before=<review id>` | Admins | `{ reviews: AdminReview[], nextBefore: string \| null }`, 50 at a time |
| `PATCH /api/admin/reviews/:id` | Admins | Body `{ hidden: boolean }`. Answers `{ ok: true }` |

`photo` is base64 without a `data:` prefix. The server accepts only real WebP or JPEG files, checked by their first bytes, up to `DRIVER_PHOTO_MAX_BYTES`.

Everything under `/api/drivers/:id` answers 404 when the driver does not exist or their vehicle is switched off.

## Choices worth knowing

- **The count and sum of stars are stored on the driver**, and worked out again from the ratings in the same batch as every change. Every open app asks for `/transit` twice a minute, and adding up all ratings each time would use up the free plan's daily rows.
- **Driver ids are never used again** (`AUTOINCREMENT`), so an old link or a saved photo can never show the wrong person.
- **Only the month leaves the server**, not the time with an instruction to hide it. A driver who keeps looking can still see when a new review appears. Showing new ratings only from the next day, as the leaderboard does, would close that.
