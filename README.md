# Model agency platform

A place for modelling agencies to run their work, with a public website for each agency.

- **For the agency:** models, bookings, castings, clients, contracts, training, invoices, pay runs and reports.
- **For models:** their own account with their work, travel, hours and pay.
- **For clients:** their own account with the models and bookings shared with them.
- **For visitors:** each agency's own website, which the agency builds itself. There is also a sample site for one model, at `/demo`.

Built with React, the Next.js App Router, TypeScript and Tailwind CSS, on [vinext](https://github.com/cloudflare/vinext). It runs on Vercel with a Turso database, or on Cloudflare with D1.

## Run it on your computer

You need Node 22.13 or newer. On Windows, keep this folder somewhere with a short path, such as `C:\model-site`.

1. `npm install`
2. Make a file called `.dev.vars` with one line: `ADMIN_PASSWORD="a password of at least 12 characters"`
3. `npm run db:local` (answer yes)
4. `npm run dev`, then open the address it shows. Make an account at `/join` to start a workspace. The sample site's private page is at `/admin`.

After getting new code, run `npm run db:local` again, because it may need new tables. If pages stop loading, press Ctrl+C and run `npm run dev` again.

## Check it

| Command | What it does |
| --- | --- |
| `npm run typecheck` | Checks the code for mistakes |
| `npm run test:quick` | The tests that need no running site, in seconds |
| `npm run test:platform` | Checks the platform. Needs `npm run dev` running in another window |
| `npm test` | Checks the sample site, also with `npm run dev` running. It clears the sample site's test data on your computer first, never the data online |
| `npm run types` | Remakes the types for the database |

If a test says the database is locked, run that file again on its own.

## Where things are

| Folder | What's in it |
| --- | --- |
| `app/` | Pages and the server's addresses |
| `components/studio/` | The agency's workspace |
| `components/me/`, `components/client/` | Models' and clients' own accounts |
| `components/game/`, `lib/game/` | The dress-up and catwalk game at `/play` |
| `components/site-builder/` | Agencies' own websites |
| `components/site/`, `components/admin/` | The sample site and its private page |
| `components/ui/` | Buttons, icons, form fields and motion |
| `lib/platform/` | The platform's rules and database work, one folder for each module |
| `lib/` | The sample site's words, French, dates and photo spots |
| `lib/server/` | Sign-in, saved data and checks on everything that comes in |
| `migrations/` | The database's tables |
| `docs/platform/` | How each module works. Start with [BUILDING.md](docs/platform/BUILDING.md). [PROGRESS.md](docs/platform/PROGRESS.md) says what was added and what is left |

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
