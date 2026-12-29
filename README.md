# CampusOrbit

See where UP Mindanao ikot jeeps were last seen, even with weak signal. Students report sightings, and reports made without signal are saved on the phone and sent later.

## Run it on your computer

You need Node.js 22 or newer.

```bash
npm run setup
cp API/.dev.vars.example API/.dev.vars
```

Then start these in two terminals and open http://localhost:5173:

```bash
npm run dev:api
```

```bash
npm run dev:web
```

Sign in with any `@up.edu.ph` address. `admin@up.edu.ph` is an admin. This passwordless sign-in works only on your own computer.

Run every check with:

```bash
npm run check
```

## Learn more

- [How it works](docs/01-how-it-works.md), in plain language
- [Tech stack](docs/02-tech-stack.md)
- [Setup and deploy](docs/03-setup-and-deploy.md): Google sign-in, Cloudflare and the pilot checklist

## Team and licence

Jed Somera, Zach Tia and Joshua Papica built the original CampusOrbit. Jed leads the project and rebuilt it as this open-source version.

The code is under the [MIT licence](LICENSE). The UP Mindanao seal and the team's photos are not part of it.
