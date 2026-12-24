# Bookings

Adds, plans and tracks jobs from first enquiry to done. Uses the shared `jobs` and `job_models`, and keeps everything else in its own tables.

## How it works

- **Status.** `lib/platform/bookings/status.ts` is the only place that says which moves are allowed. An option or a confirmed booking needs dates and a model.
- **Saving.** Changes to an existing booking go through `saveChange` in `save.ts`: one batch with the change, a line in the booking's history and one in the workspace's.
  The history line's `action` is set to NULL when a rule is broken. The column is NOT NULL, so the database undoes the whole batch.
  That is what stops two people confirming the same model for the same day at once. It also covers changing dates or adding a model on a confirmed booking.
- **Two people editing.** The edit form carries a mark of how the booking looked when it opened (`lib/platform/seen.ts`). Saving over a newer change is refused.
- **Options.** While a booking is on option it holds one row for each model and day. First, second and so on is counted from the live rows ahead, so nobody has to
  move anyone up. Leaving the option status, changing dates or taking a model off removes the rows that no longer fit. Bookings behind get a line in their history.
  An option holds to the end of its last day in the workspace's timezone. Renewing one that has ended puts it at the back.
- **Away.** `free.ts` finds who is away or already confirmed on a booking's days. Being away is a warning, not a refusal, because plans change. The reason is only read for people with `write`.
- **Who's free.** `roster.ts` turns bookings and dates into one square for each model and day, up to 31 days. Options and trips still count as free, because both can be moved.
- **Usage.** `usage_until` is the last day the client may use the pictures. To do lists it from 30 days before to 30 days after. A copied booking doesn't keep it.
- **Travel.** `travel.ts` keeps journeys and stays, for one model or everyone. Models see their own on their page, with the reference. The call sheet shows them without it. Copied bookings start without any.
- **Fees.** Only read from the database for people with the `money` permission. The history says a fee changed, not the amount.
- **Call sheet.** `loadSheet` reads only what may be shown, for the print page and the private link alike. A contact's phone and email are on it only if someone ticked the box.
- **Deal memos.** `memos.ts` copies the job, the pay and the terms into `deal_memos` as they are when it's written, so a later change to the booking can't change what was agreed. `memoChanges` says what is different now.
  A model answers once, on their own page. A new memo closes the unanswered one before it. They show fees, so staff need `money`.
- **Hours.** `hours.ts` has the sums and `timesheet.ts` the rest. One line for each model and day. Overtime is worth the fee shared over all the full days, times the overtime rate, rounded once.
  A booking has one live invoice for overtime at a time: `job_hour_rules.claims` is set to NULL when there already is one, which the database refuses.
- **Copying.** `copy.ts` makes a new enquiry from a booking, with its schedule moved to the new dates. Options, history and links stay behind, and so do fees when the person copying can't see them.
- **Calendar link.** `feed.ts` serves options and confirmed work at `/api/s/calendar/<token>`, for a calendar app to follow. It belongs to one person and stops when they leave the workspace.

## Tables

`booking_details`, `booking_schedule`, `booking_contacts`, `booking_items` (wardrobe and packing), `booking_options`, `booking_history`, `booking_shares`. All in `migrations/0030_bookings.sql`, `booking_travel` in 0107, `deal_memos` in 0121, `job_hours` and `job_hour_rules` in 0122.
A job made by another module may have no `booking_details` row; everything copes with that.

## Pages

`/studio/<org>/bookings`, `/board`, `/calendar`, `/free`, `/new`, `/<id>`, `/<id>/edit`, `/<id>/sheet`, `/<id>/memos`, `/<id>/hours`, and `/s/bookings/<token>` for the private call sheet.

## API, under `/api/studio/<org>/bookings`

| Route | What it does |
| --- | --- |
| `GET`, `POST` / | List with filters, add |
| `GET` /calendar, `GET` /`<id>`/calendar | Calendar files |
| `GET` /export | The filtered list as a spreadsheet |
| `POST` /import | Bookings from a spreadsheet. See `connections.md` |
| `GET`, `PUT`, `DELETE` /`<id>` | Read, edit, delete |
| `POST` /`<id>`/status | Move to another status (`from`, `to`, `until`, `reason`) |
| `POST` /`<id>`/models, `PUT`, `DELETE` /`<id>`/models/`<model>` | Add a model, set the fee, take off |
| `PUT`, `DELETE`, `POST` /`<id>`/options | Set the end date, release days, place them again |
| `POST` /`<id>`/options/first | Put a model's option ahead of the others for some days |
| `PUT` /`<id>`/travel, `PUT` /`<id>`/schedule, `PUT` /`<id>`/contacts | Save the whole list |
| `POST` /`<id>`/checklist, `PUT`, `DELETE` /`<id>`/checklist/`<item>` | Checklist items |
| `GET`, `POST` /`<id>`/memos, `DELETE` /`<id>`/memos/`<memo>` | Read, write and take back deal memos |
| `GET`, `POST`, `PUT` /`<id>`/hours, `DELETE` /`<id>`/hours/`<line>` | Hours, and what counts as overtime (`PUT`) |
| `POST` /`<id>`/hours/invoice, `GET` /`<id>`/hours/export | A draft invoice for the overtime, the hours as a spreadsheet |
| `POST` /`<id>`/share, `DELETE` /`<id>`/share/`<link>` | Make and cancel private links |

`GET /api/s/bookings/<token>` is the calendar file for someone with a private link.

`PUT` /`<id>`/days saves the days that differ (`days`: `day`, `call_time`, `location`).

## Days that differ (`day-times.ts`, `day-times-save.ts`)

A booking has one call time and one location. Any of its days can have its own, in `booking_days` (0190), and an empty one means as on the booking. Use `onDay` in code and `columnOn` in a query, so every page gives the same answer. It counts on the call sheet, calendars, today's shoots, the itinerary, travel warnings and the model's own pages. Deal memos and written messages use the first day's.

A trigger clears days that stop being part of the booking, because dates change in several places. A copied booking takes them along, moved to its own dates.

## Not done

- A clash is refused, with no way to override it. Two half-day jobs on one day for one model can't both be confirmed.
- When an option runs out, the bookings behind move up but get no line in their history, because nothing runs at that moment.
- Nothing is sent: links and calendar files are copied or downloaded by hand.
- Extra hours are charged to the client. A model’s own agreement may price them differently, so check the invoice line before issuing it.
