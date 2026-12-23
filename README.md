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

## Put it online

1. `npx cf auth login`
2. `npx cf d1 create --name model-site`, then put the ID it gives you in `cloudflare.config.ts`
3. `npx cf d1 migrations apply YOUR-ID`
4. `npm run build` and `npm run deploy`
5. Set `ADMIN_PASSWORD` as a secret on the Worker in the Cloudflare dashboard

Sample photos are from Unsplash and icons are Uicons by Flaticon. Both are credited in the footer. Keep the Flaticon credit.
