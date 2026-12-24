# Parts that look across the whole workspace

These read from every module, so they are the first to break when a table changes.

| Part | File | What it reads |
| --- | --- | --- |
| Search, Ctrl K | `lib/platform/search.ts` | Models, bookings, clients, castings, packages, contracts, invoices and quotes |
| To do, `/todo` | `lib/platform/attention.ts` | What is late or due. Each rule says which permission it needs |
| Reports, `/reports` | `lib/platform/reports.ts` | One year by model, client and month. Also how castings and applications went. Needs `money` |
| Files, comments, team tasks | see `shared.md` | Models, clients and bookings |
| Backup | `lib/platform/team/backup.ts` | Every table in `tables.ts`. Owners only |
| Help, `/help` | `app/studio/[org]/help/page.tsx` | Nothing. Change its answers when you change how something works |

## Shared pieces for pages

- `components/studio/pick.tsx`: the menu for every form. `components/studio/pages.tsx`: links to the pages either side of a list.
- `recordTitle` in `lib/platform/tab.ts`: the tab's title for a page about one record.
- `/api/health`: 200 while the site and its database answer, 503 when they don't.

## Adding to them

- **Search:** add a group with its SQL. Leave out anything the member can't see, instead of hiding the result: a result that is missing still tells someone their guess was right.
- **To do:** add a rule. Give `sql`, which gets the workspace, today, the last day that counts and whether fees may be seen, and `read`, which turns a row into words.
- **Private links:** use `readUntil` and `isToken` from `lib/platform/links.ts`, and `LinkMaker` for the form. Keep only the hash. Add the table to `notBackedUp`.

## Headers

`next.config.ts` gives the studio, sign-in and `/s/` pages a strict policy: no framing, nothing from other sites, no copies kept. A new outside address will be blocked until it is added there.
