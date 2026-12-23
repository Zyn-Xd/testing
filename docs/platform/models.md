# Models

The roster: who the workspace represents, their measurements, photos and dates.

## What it does

- **Roster** (`/studio/<handle>/models`): photo cards, 24 to a page. Search by name or city (and email, for people who can change records), and filter by status, tag, skill, measurements and free dates. Every search has its own address.
- **One model**: details, tags, skills, measurements with a dated history, unavailable dates, travel, confirmed bookings, and photos in two ordered books, portfolio and digitals.
- **Comp card** (`/models/<id>/card`): prints on one A4 page. The cover is on the front. The first four other portfolio photos and the measurements are on the back.
- Models are archived, never deleted.
- **Compare** (`/models/compare?m=<id>&m=<id>`): up to four models side by side.
- **Import and export** (`/models/import`, `GET .../models/export`): a spreadsheet, checked before anything is saved. The headings are the same both ways. Dates with slashes are read day first.
- **Their own page** (`/s/models/<token>`): a model sees their options and confirmed work and adds dates they can't work. No fees, private notes or staff reasons. Options show their days only. A model can only take off dates with `by_model = 1`.
- **Applications** (`/models/applications`): people who applied on the agency's website. Off until a manager opens the form. Under-18s must name a parent or guardian, and the form never takes photos. Accepting makes one model, even if two people accept at once.

## Rules

- Email, phone, date of birth, notes and the reason for unavailable dates only leave the server for people with `write`. Everyone in the workspace sees the "Under 18" badge.
- Measurements are saved as one full set per day. The newest day is the current set. Lengths are in cm and shoes are EU sizes, to the nearest half.
- "Free" means no `unavailable` dates and no **confirmed** booking (`jobs` with `job_models`) on those days. Options don't block. Travel is shown but doesn't block.
- Up to 1,000 models in a workspace, 30 photos in a book, 200 sets of dates for a model, and 20 tags and 20 skills for a model.
- Without a chosen cover, the first photo is used, portfolio before digitals.

## Tables (0010_models.sql)

`model_details`, `model_measurements`, `model_labels` (tags and skills), `model_dates` (unavailable and travel), `model_photos` (order), `model_photo_files` (the pictures, two sizes each).
A model added by another module may have no `model_details` row, so join it with LEFT JOIN.

## Routes, under `/api/studio/<handle>/models`

| Route | What it does |
| --- | --- |
| GET, POST `/` | Find models with the same filters as the page; add one |
| GET, PUT `/<id>` | Everything about one; change details, tags and skills |
| PUT `/<id>/status` | `active`, `paused` or `archived` |
| PUT `/<id>/measurements`, DELETE `/<id>/measurements/<day>` | Save or delete a day's set |
| POST `/<id>/dates`, DELETE `/<id>/dates/<date id>` | Unavailable dates and travel |
| POST, PUT `/<id>/photos` | Add a photo; put a book in a new order |
| GET, PUT, DELETE `/<id>/photos/<photo>` | The picture (`?size=small`); make it the cover or move it to the other book; delete |

## For other modules

- `publicModels(orgId, ids)` in `lib/platform/models/public.ts`: name, measurements and cover photo id. It leaves out archived models and ids from other workspaces. It says nothing about age.
- `getPhotoFile(orgId, modelId, photoId, size)` in `lib/platform/models/photos.ts`: the picture itself. It doesn't check who is asking, so a public page must check its own link first.

## Not done

- Deleting a model for good, for example when someone asks for their data to be erased.
- Choosing which photos go on the comp card, other than by their order.
- A public link to a comp card.
- Past dates aren't shown, though they are kept.
