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
