# Finding and developing models

Appointments, scouting, test shoots and apartments. Four small modules that share one idea: things an agency does for its models around the paid work.
Their pages are mostly made of `SaveForm`, `Press` and `Fold` in `components/studio/save-form.tsx`: the fields come from the page, so a new form usually needs no code in the browser.

## Appointments (`/appointments`, 0130)

Go-sees, fittings and meetings, a week at a time. Adding one for several models makes a row for each, so each has its own result.
`clashes.ts` points out another appointment at the same time, a confirmed booking or days away. It never refuses, because people do fit a go-see around a job.
What the client said is left out for people who can only look, and never shows on the model's own page.

## Scouting (`/scouting`, 0128)

People someone noticed, from spotted to signed. They haven't asked to be here, so:

- Everything needs `write`, and the workspace's history never names them. Deleting one leaves nothing behind.
- Someone known to be under 18 can't be moved past "Spotted" until a parent or guardian is written down (`needsGuardian`).
- "Signed" only happens by making them a model, which needs a date of birth. Two people doing it at once make one model.

This is separate from applications, where people wrote to the agency themselves.

## Test shoots (`/tests`, 0129)

Pictures for a model's portfolio, with a list of photographers and others at `/tests/people`. They aren't bookings, so they never touch options, fees or invoices.
`stillOpen` lists what to settle first: who takes the pictures, how they can be used, and who goes with anyone under 18.

## Apartments (`/apartments`, 0127)

Beds, who sleeps where, and what a night costs. `until` is the morning someone leaves, so another person can have the bed that night.

- Triggers refuse one bed too many and one model in two places. They count only the nights someone arrives, because that's when a place is fullest.
- Everyone sees who is where. Prices and every change need `money`.
- A stay can be charged to the model once, as a cost (`money_charges`), and only if the day they were told the price is on or before the first night. Changing the price or nights clears that day.
- New York's Fashion Workers Act asks agencies to say the price before a stay begins. The rule here follows that idea everywhere, but it's a safeguard, not legal advice.

## On a model's own page

All of these show there apart from scouting: what is coming up, with what the model needs to know and none of the team's notes.

## Not done

- Test shoots and appointments aren't in the calendar link yet.
- Beds aren't told apart: a place has a number of them, not rooms.
- Scouted people aren't deleted by themselves after a while. Someone has to do it.
