# Reports, goals and connections

Reports people put together themselves, goals, a year in review, keys that let the agency's own tools read its records, and bringing records in from a spreadsheet.

## Pages, under `/studio/<handle>`

| Page | What it does | Who |
| --- | --- | --- |
| `reports/own` | Saved reports: your own and the team's | read |
| `reports/own/new`, `reports/own/<id>` | Choose a subject, columns, filters, grouping and a total. A table, with a chart when grouped. Save, download, print | read, saving needs write |
| `reports/goals` | Goals for a month or a year, and how they're going | read, changing needs manage |
| `reports/review` | A year beside the year before | money |
| `team/connections` | Keys, and every kind of link, invite and account that lets someone in, with what each gives away | manage |
| `team/connections/api` | The guide for programmers | manage |
| `bookings/import` | Bookings from a CSV file, like `clients/import` and `models/import` | write |

The Reports menu item still needs `money`. People without it reach their reports from Bookings and from Help.

## Routes, under `/api/studio/<handle>`

`GET, POST reports/own` · `PUT, DELETE reports/own/<id>` · `GET reports/own/run` (the spreadsheet) · `POST reports/goals` · `DELETE reports/goals/<id>` · `POST team/keys` · `DELETE team/keys/<id>` · `POST bookings/import`

## Tables

| Table | What it holds |
| --- | --- |
| `own_reports` (0170) | A name, the choices as an address query, and whether it's shared. A client, model or branch it is about has its own column, so the report goes when that record is erased |
| `goals` (0171) | One target for each kind and period |
| `api_keys` (0172) | A key's hash, name, scopes, last day and last use. Not in the backup |

## Your own reports

- **SQL comes only from the lists in `lib/platform/reports/subjects.ts`.** `spec.ts` keeps a choice only if it is a name in those lists. Days, ids and labels are bound as values.
- Without `money`, columns with amounts are taken out before anything is read, so they can't be shown, sorted by or added up. A saved report that used them opens as a count, with a line saying that parts aren't shown. A report about invoices or expenses isn't listed, and answers 404.
- Up to 5 years, 200 rows on the page and 5,000 in the file. A person can keep 50 private reports and a team 100 shared ones.
- Private reports go when their maker leaves. Shared ones stay. An owner's full backup has private ones in it too.
- To add a column, filter or group, add it to `subjects.ts`. The page, the file and the test that runs every choice pick it up.

## Goals

"At this pace" (`pace.ts`) is what came in so far, carried on at the same rate for every day of the period. If more than that is already booked, it's what is booked. It says nothing in the first 7 days of a month or 30 days of a year. It knows nothing of busy seasons, so the same point last year is always beside it. Money goals are hidden from people without `money`.

## The API

`GET /api/v1/`, `/api/v1/<part>` and `/api/v1/<part>/<id>`, where a part is `models`, `bookings`, `clients` or `invoices`. Send `Authorization: Bearer studio_…`.

- `lib/platform/api/parts.ts` lists every field once. The answers, the SQL, the errors and the guide are all made from it. **Add a field there and nowhere else, and think about whether it's private first.**
- Keys are made by people with `manage`, shown once, and kept only as a hash. A `money` key needs a maker with `money`. The maker's role is checked on every request, and a trigger deletes their keys when they leave or stop being a manager. Coming back doesn't bring them back.
- Lists are ordered by last change, then id. A record that changes while a tool is reading moves to the end, so it can be seen twice but not missed. Triggers in 0172 count a payment, a label or a measurement as a change to the record it belongs to. **A new table shown in an answer needs such a trigger.**
- 120 requests a minute for each key. 50 records to a page, 100 at most.
- Left out on purpose: notes, files, dates of birth, papers, and models' and contacts' own emails and phone numbers. Measurements are null for anyone under 18 and for anyone without a date of birth.

## Importing

`readTable` in `lib/platform/clients/table.ts` reads the file for all three. The body is `{ file, columns?, save?, likely? }`.

- Without `columns`, headings are guessed, and a file without the needed column is refused.
- With `columns: []`, headings are guessed and `missing` names the needed column, so the page can ask.
- With one key for each heading, or `""` to leave it out, those are used. Keys that aren't on the list count as left out.
- Rows with a problem are left out, and so are likely duplicates unless asked for. The rest are saved together, or none are.
- Bookings find clients and models by name. Two with the same name are never guessed between. A confirmed booking can't share a model and a day with another, and that is checked again while saving. Options can't be imported, because their order matters. A fee needs exactly one model, and `money`.
- Nobody is told about imported bookings.

## Not done

- **Sending changes out.** Nothing here calls another address, so a tool has to ask. Webhooks would need signing, retries, and a check that an address isn't inside our own network.
- Writing through the API.
- A tool can't see from `updated_since` that a record was deleted. It has to read the whole list again now and then.
- Reports by email on a schedule.
- Goals for one branch or one person.
- Reading Excel's own `.xlsx` files. Save them as CSV first.
- Importing several fees on one booking, or one line for each model.
