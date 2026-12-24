# Castings

Castings run from a client's brief to a booking. Packages show a client some models and collect their answers.

## What it does

- **Castings**: title, client, description, location, shoot days, deadline, and up to 20 roles with how many are wanted and what they need. The list filters by title, status and client.
- **People**: active models are put forward for a role and move through suggested, sent, shortlisted, callback, chosen or passed. The rules are in `lib/platform/castings/rules.ts`. A draft can't send anyone on, a closed casting can't change, and a role can't have more chosen than it wants.
- **Scores**: everyone who can change records gives each person put forward a score from 1 to 5. The average shows beside their name, with who gave what. Clients and models never see them.
- **Notes**: for the team only, about the casting or one person. People delete their own; owners and managers can delete anyone's.
- **Invitations** (`invites.ts`): a model is asked on their own page whether they want to be put forward, and answers there. Staff see the answer beside their name.
- **On the website** (`calls.ts`): a manager can advertise a role at `/m/<handle>/castings`. It has its own words and a last day. The client and the brief are never shown; the place and shoot days are. It is public only while the casting is open. Someone who applies becomes an `applications` row, and accepting them puts them forward for the role.
- **Appointments**: a run of times on one day, on the workspace's clock. SQL stops a taken time being taken again, times in one casting overlapping in the same place, and one model being in two places at once across the workspace. “Give out the free times” hands them to everyone without one, in name order.
- **Running order**: `/castings/<id>/times` prints who comes when, one list for each day and room, without scores or notes.
- **Booking**: everyone chosen becomes one `jobs` enquiry with `job_models`, and the casting closes. This happens once. If the booking is later deleted, the casting can be opened and booked again. Fees start at 0.
- **Copying**: a copy is a draft with the same client, brief and roles. Dates, people, notes and appointments stay behind.
- **Packages**: up to 60 models in order. The title, message and notes are written for the client and shown to them. Each package has up to 20 private links, which last 1 to 90 days. Each link has its own answers.
- **As a spreadsheet** (`export.ts`, `/<id>/export`): who is up for each role, their answer, score and appointment. Notes are left out.

## Private links

`/s/castings/<token>`. Only the token's hash is kept, so a link is shown once. Each time the page is loaded adds one to a number; nothing about the visitor is kept with it. Reloads and apps that preview links count too. Answering goes through the shared `limit()`, which keeps a hashed address for a day to stop abuse.

Client pages get models only from `publicModelDetails` in `lib/platform/castings/shared.ts`: name, photos and newest measurements. Under-18s have no digitals or measurements there. Photos come from `/api/s/castings/<token>/photos/<photo>`, which checks the link every time.

## Tables (0040)

`castings`, `casting_roles`, `casting_people`, `casting_notes`, `casting_slots`, `packages`, `package_models`, `package_links`, `package_answers`. Later: `casting_invites` (0098), `casting_calls` (0100), `casting_scores` (0105).

## Routes

Under `/api/studio/<org>/castings`: `/`, `/<id>`, `/<id>/status`, `/<id>/people`, `/<id>/people/<person>/score`, `/<id>/notes`, `/<id>/slots`, `/<id>/slots/fill`, `/<id>/booking`, `/<id>/copy`, `/<id>/calendar`, `/<id>/invites`, `/<id>/calls/<role>`, `/packages`, `/packages/<id>`, `/packages/<id>/links`, `/packages/<id>/shortlist`. For clients: `PUT /api/s/castings/<token>`.

## Not done

- Nothing is emailed. Links are copied and sent by hand, and nobody is told about appointments.
- A client's answers don't move anyone by themselves. Staff press “Shortlist the yeses” on the package, or move people one by one.
