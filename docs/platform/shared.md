# Files, comments and tasks

Three parts used by more than one module. Files and comments belong to one model, client or booking. `lib/platform/about.ts` says which, and checks that the record is in the workspace.

## Files

`lib/platform/files/`, tables `files` and `file_parts` (0094). Up to 4 MB each, kept in the database in parts.

- The kind of file is read from its first bytes, not from its name.
- Only people with `write` see files. One marked as being about money needs `money` too.
- Every opening is written to the workspace's history.
- A file can have a last day. To do lists it 30 days before.
- Files aren't in the backup, only their details.

## Comments

`lib/platform/comments.ts`, table `comments` (0095). Everyone in the workspace reads them. People with `write` add them, and can choose who is told. Models and clients never see them.

## Team tasks

`lib/platform/tasks.ts`, table `team_tasks` (0096), shown on To do. A task given to someone sends them a notice. Finished ones are deleted after 90 days.

## Erasing for good

`lib/platform/erase.ts`, `POST /api/studio/<handle>/erase` with `kind`, `id` and the person's password. For owners and managers, and only for an archived model or client.

- Most of it goes through `ON DELETE CASCADE`. The rest are places a name was written down: history lines, a booking's history, notices, applications, package answers and website messages.
- Issued invoices, payments, advances and costs of a model, and signed contracts stay, with the name on them. The page says so.
- It's refused while money is owed, because that couldn't be sorted out afterwards.
- `tests/platform/erase.test.mjs` looks through every table with an `org_id` for the name and the id, so a new table that keeps either will fail it.
