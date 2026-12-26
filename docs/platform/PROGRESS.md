# Progress

What the `expansion` branch adds to `main`, and what is left. Each feature came in its own commit with its own tests, so `git log main..expansion` has the detail.

## Added in the first round

Files, comments and team tasks; To do; applications from the website; models' own pages and answers; checks; biographies; saved searches; casting invitations and public calls; usage dates; client statements; yearly reports; website visits; backups; recovery codes.

## Added in the second round

| Area | What | Migration |
| --- | --- | --- |
| Bookings | A warning when someone is away, Who's free, travel and hotels | 0107 |
| Castings | Scores, appointments side by side in different rooms | 0105, 0118 |
| Models | Applicants' shortlist and meetings, comp cards by private link | 0106, 0117 |
| Clients | Lookalikes marked as different | 0114 |
| Money | Copy an invoice or quote, repeat an invoice | 0115 |
| Reports | Months ahead, client habits, how models did | none |
| Messages | Templates filled in from a booking, model or client | 0108 |
| Website | Quotes, redirects for moved pages, boards, starting layouts, news | 0109 to 0111 |
| Team | Announcements can be changed, choice of notifications, branches, history as a spreadsheet | 0112, 0113, 0116 |
| Everywhere | Erasing a model or client for good, more indexes | 0119 |

All of these only add tables, columns, indexes and one replaced trigger (0118). None changes or removes saved data.

## Added in the third round

| Area | What | Migration |
| --- | --- | --- |
| Saving | Bookings, clients and models refuse to save over someone else's newer change. Forms ask before you leave with unsaved changes | none |
| Bookings | Put an option first by hand, the list as a spreadsheet, the board for one model or branch | none |
| Castings | Copying, a running order to print, giving out free times, a calendar file, shortlisting a client's yeses, deadlines on To do, people as a spreadsheet | none |
| Contracts | Change who a draft is about, the list as a spreadsheet, a template from another one | none |
| Models | Photos chosen for the comp card, earlier work, turning 18 on To do, order of the roster, exporting a search | 0120 |
| Clients | Exporting a search | none |
| Money | Who owes what by lateness, reminders to send yourself, expenses by category | none |
| Team | A list of every open private link, a new link for an open invite, devices named at sign-in, a nudge about recovery codes | none |
| Website | Finding a model by name, sitemaps in `robots.txt`, structured data for news and breadcrumbs | none |
| Everywhere | Tab titles that name the record, error pages for visitors, a skip link, `/api/health` | none |
| Tests | Who may use every address, form checks, the migrations run on an empty database, `npm run test:quick` | none |

## Added in the fourth round

| Area | What | Migration |
| --- | --- | --- |
| Bookings | Deal memos a model reads and accepts, hours and overtime with a draft invoice | 0121, 0122 |
| Money | Advances and costs taken off what a model is owed, mother agencies and their share, a price list | 0123 to 0125 |
| Models | Permission before an image is copied or changed with AI | 0126 |

These add tables, indexes, a view and triggers. 0123 replaces one trigger so that payments to a model count advances and costs. None changes or removes saved data.

## Added in the fifth round

| Area | What | Migration |
| --- | --- | --- |
| Apartments | Beds, stays, and charging a stay to someone who knew the price | 0127 |
| Scouting | People noticed, from first sight to signing | 0128 |
| Test shoots | Planning them, and a list of photographers and others | 0129 |
| Appointments | Go-sees, fittings and meetings, with clashes pointed out | 0130 |

See `development.md`. These only add tables, indexes and triggers.

## Added in the sixth round: models' own accounts

| Part | What | Migration |
| --- | --- | --- |
| Accounts and invites | A login for a model or a parent, for any number of agencies | 0131 |
| Calendar | Their month, and a feed for their phone | 0132 |
| Pay | Their statement, when the agency shows it | 0133 |
| Files | Shared both ways, and the contracts they signed | 0134 |
| News | What's new since they last looked | 0135 |
| Costs | Asking for money back, with receipts | 0136 |
| Profile | New photos, details and measurements, saved after a yes | 0137 |

See `model-accounts.md`. 0134 also adds columns to files and accounts. None changes or removes saved data.

## Added in the seventh round

| Area | What | Migration |
| --- | --- | --- |
| Clients | Their own login by invite, with their options and bookings | 0138 |
| Castings | Showing a package in a client's account, with each person's own answers | 0138 |
| Money | Quotes to accept, invoices and a statement in a client's account, for the people the agency chooses | none |
| Contracts | Contracts to read in a client's account | none |
| Clients | Asking for a booking, and asking to confirm or let go of held dates | 0139 |
| Inbox | Messages with models and clients who have an account, one at a time or to a whole booking | 0140 |

See `client-accounts.md` and `talks.md`. These add tables, triggers and one column on `packages`. None changes or removes saved data.

## Added in the eighth round

| Area | What | Migration |
| --- | --- | --- |
| Shoots | Hours sent by models, counted once the agency agrees | 0141 |
| Shoots | On my way, here and finished, with a page of today's shoots | 0142 |
| Shoots | All travel in one place with warnings, itineraries for models, and what's missing after a booking | none |
| Money | Paying several models at once, with their bank details, warnings about new ones, and a file for the bank | 0150 |
| Money | Tax by quarter, a year statement for each model, and what each booking made | none |
| Money | Credit limits and "on stop" for clients, money off a line, and a chosen first invoice number | 0151 |
| Reports | Reports people put together themselves, goals, and a year in review | 0170, 0171 |
| Connections | Keys that let other programs read the workspace, a guide for programmers, and a page of everything open to the outside | 0172 |
| Imports | Bookings from a spreadsheet, and columns matched by hand | none |
| Training | Guides with lessons, pictures, checklists and questions, or one of eight ready ones | 0180 |
| Training | Giving guides to models by name, tag or board, or to everyone new, and seeing who has read what | 0181 |
| Training | A plan for each model: goals, notes, levels over time, and feedback the agency can share | 0182 |
| Website | Nine new kinds of section, a sliding photo row, and seven ready-made layouts whose placeholder words stop publishing | none |
| Website | Drag, duplicate, hide, copy to another page, undo and redo, and a live preview at three widths | 0160 |
| Website | Own colours with a contrast check, more styles, a shared photo for each page, and keeping a page out of search engines | none |
| Website | Filters on public lists of models, using only what visitors can already see | none |

See `site.md`, `shoots.md`, `pay-runs.md`, `connections.md` and `training.md`. None changes or removes saved data.

## Added in the ninth round

| Area | What | Migration |
| --- | --- | --- |
| Bookings | A call time and place of its own for any day of a booking | 0190 |
| Shoots | Finishing a shoot that runs past midnight | none |
| Money | A second person's approval before a pay run is paid | 0191 |
| Game | Dress and walk, at `/play`: dress a model in 3D for a show and walk them to a beat | none |

See `bookings.md`, `shoots.md`, `pay-runs.md` and `game.md`. None changes or removes saved data.

## Left out, and why

- **Sending email, taking card payments, reminders at a set time.** They need an account with another company, or something that runs by itself. Until then links are copied, and what's due shows on To do.
- **Roles set person by person.** There are four fixed roles. Mixed rights are easy to get wrong where fees and passports are involved.
- **Hiding one branch's records from another.** A branch is a label for lists and figures.
- **Restoring a backup.** The file can be downloaded, but can't be loaded back in yet.

Each module's own page has a "Not done" list with the smaller gaps.
