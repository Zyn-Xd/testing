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

## Left out, and why

- **Sending email, taking card payments, reminders at a set time.** They need an account with another company, or something that runs by itself. Until then links are copied, and what's due shows on To do.
- **Roles set person by person.** There are four fixed roles. Mixed rights are easy to get wrong where fees and passports are involved.
- **Hiding one branch's records from another.** A branch is a label for lists and figures.
- **Restoring a backup.** The file can be downloaded, but can't be loaded back in yet.
- **Discounts, and a starting number for invoices.** Both change rules the database checks on every invoice.

Each module's own page has a "Not done" list with the smaller gaps.
