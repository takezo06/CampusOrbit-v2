# Setup and deploy

Do these once, in order. Never paste a secret into a chat, a commit or an issue.

## 1. Google sign-in

1. In the [Google Cloud console](https://console.cloud.google.com/), create a project and set up the OAuth consent screen. It only needs the basic `openid`, `email` and `profile` information.
2. Create an **OAuth client ID** of type **Web application**.
3. Under **Authorized JavaScript origins**, add `http://localhost`, `http://localhost:5173` and, after step 2 below, your deployed address.
4. Put the client ID in `GOOGLE_CLIENT_ID` in `API/wrangler.jsonc`. It is not a secret. The app does not use a client secret.

If Google only lets people inside an organization or on a test list sign in, change the audience in the consent screen settings. The app itself refuses anyone outside `@up.edu.ph`.

## 2. Cloudflare

Log in and create the database, from the `API` folder:

```bash
cd API
npx wrangler login
npx wrangler d1 create campusorbit
```

Copy the `database_id` it prints into `API/wrangler.jsonc`. Then, from the project folder, run every check, create the tables and publish:

```bash
npm run deploy
```

It prints your address, such as `https://campusorbit.<your-name>.workers.dev`. Add that address to the Google origins from step 1.

Set the admins, separated by commas. This is stored as a secret, so the addresses stay out of the repository:

```bash
cd API
npx wrangler secret put ADMIN_EMAILS
```

Leave `DEV_LOGIN` as `"false"` in `wrangler.jsonc`.

### The `pages.dev` address

A `workers.dev` address includes the Cloudflare account's name. `PAGES/` is a small Pages project that passes every request to the Worker, so the app also has a `https://campusorbit.pages.dev` address. Deploy the Worker first, then do this once, from the project folder:

```bash
npm --prefix API exec -- wrangler pages project create campusorbit --production-branch main
npm run deploy:address
```

Use the address it prints: if the name is taken, Cloudflare adds extra characters. Add it to the Google origins from step 1. Later `npm run deploy` runs update both addresses, so repeat `deploy:address` only after changing `PAGES/`.

## 3. Before the pilot

- [ ] Sign in with a real UP account. Check that a personal Gmail account is refused.
- [ ] In **Admin**, replace the sample plate numbers with the real ones and switch off any you don't use.
- [ ] Ask each driver whether they want to be listed, by which nickname, and with a photo or not. Then add them under **Admin**, **Vehicles**.
- [ ] Check the stop order and add each stop's map location.
- [ ] On an Android phone: install the app, turn on airplane mode, reopen it, save a report, reconnect, and check that it arrives.
- [ ] Repeat on an iPhone, including Google sign-in **from the installed app**. Installed iPhone apps can treat pop-up windows differently, so this needs a real device.
- [ ] Check that `CONTACT_EMAIL` in `FRONTEND/src/legal/contact.js` is an inbox someone reads. The legal pages show it to everyone.
- [ ] Tell students what is stored. The Privacy Policy covers this.
- [ ] Ask a lawyer or the UP data protection officer to read the three legal pages, and whether the project must register with the National Privacy Commission.

## Updating later

Run `npm run deploy` again. Students see "A new version is ready" the next time they open the app.

Until they tap **Update**, phones keep running the old website against the new API. Add to API responses freely, but do not rename or remove what the old website still reads.

## Back up the database

```bash
cd API
npx wrangler d1 export campusorbit --remote --output backup.sql
```

The file contains names and emails, so keep it private and out of the repository. Delete old copies: they still hold students who have deleted their account.
