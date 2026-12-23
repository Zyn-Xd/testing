# Model site

A portfolio and booking site, built with React, the Next.js App Router, TypeScript and Tailwind CSS.
It runs on Cloudflare through [vinext](https://github.com/cloudflare/vinext), and saves to a Cloudflare D1 database.

## Run it on your computer

You need Node 22.13 or newer. On Windows, keep this folder somewhere with a short path, such as `C:\model-site`.

1. `npm install`
2. Make a file called `.dev.vars` with one line: `ADMIN_PASSWORD="a password of at least 12 characters"`
3. `npm run db:local` (answer yes)
4. `npm run dev`, then open the address it shows. Your private page is at `/admin`.

`npm run types` checks the code. `npm test` checks the server while `npm run dev` is running.
It clears the test data on your computer first, never the data online.

## Where things are

| Folder | What's in it |
| --- | --- |
| `app/` | Pages and the server's addresses |
| `components/site/` | One file for each part of the public site |
| `components/admin/` | The private page |
| `components/ui/` | Buttons, icons, form fields and motion |
| `lib/` | Starting words, French, dates and photo spots |
| `lib/server/` | Sign-in, saved data and checks on everything that comes in |
| `migrations/` | The database's tables |

## Put it online on Vercel

1. On vercel.com, choose Add New, then Project, and import this repository.
2. Add an environment variable: `ADMIN_PASSWORD`, at least 12 characters.
3. In the project's Storage tab, add a Turso database and connect it. This sets `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.
4. Deploy. If the first deploy ran before the database was connected, it stops with a message; deploy again.

Each deploy makes any missing tables first. The database starts empty: nothing from your computer is copied.

## Or put it online on Cloudflare

1. `npx cf auth login`
2. `npx cf d1 create --name model-site`, then put the ID it gives you in `cloudflare.config.ts`
3. `npx cf d1 migrations apply YOUR-ID`
4. `npm run build` and `npm run deploy`
5. Set `ADMIN_PASSWORD` as a secret on the Worker in the Cloudflare dashboard

Icons are Uicons by Flaticon, credited in the footer. Keep that credit.
