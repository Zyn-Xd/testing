# Building a studio module

The platform lets solo models and agencies run their work: each has a workspace ("org") at `/studio/<handle>`.
The old single-model site at `/demo` and `/admin` is the demo. Leave it alone.

## Read first

`lib/platform/*` (all of it, it's short), `migrations/0003_platform.sql`, `components/studio/*`, `components/admin/parts.tsx`,
`components/ui/button.tsx`, `app/studio/[org]/*`, `app/api/studio/workspaces/route.ts`, `lib/server/http.ts`, `lib/format.ts`,
`tests/platform/helper.mjs` and `tests/platform/accounts.test.mjs`.

## What belongs to a module

For a module called `x`, create files only in these places:

| Place | What goes there |
| --- | --- |
| `migrations/00N0_x.sql` | Its tables. Each module has its own block of ten numbers |
| `lib/platform/x/` | Types, checks on input, database queries, pure logic |
| `app/api/studio/[org]/x/` | API routes |
| `app/studio/[org]/x/` | Pages (server components that load data) |
| `components/studio/x/` | Its forms and interactive parts |
| `tests/platform/x*.test.mjs` | Tests |
| `docs/platform/x.md` | One page: what it does, tables, routes, what's not done |

Never edit shared files or another module's files. If you need a shared change, say so in your final report.
`models`, `clients`, `jobs` and `job_models` are shared tables: use them, and add your own details in your own tables beside them.

## Rules that matter most

1. Every API route starts with `requireMember(request, org, permission)`, every page with `pageMember(org, permission)`.
2. Every query on workspace data filters on `org_id`. Check ids sent by a visitor with `getCore` or an equal check of your own,
   including ids inside lists and ids pointing at other records. Test that another workspace gets a 404 for reads, changes and deletes.
3. Fees, prices and invoices are only sent to people with the `money` permission: leave them out of the data itself, not just the screen.
4. Values go in with `.bind()`. SQL text is never built from input.
5. Input goes through `lib/platform/input.ts`. Give every list and text a limit. Lists on screen have pages or a limit.
6. Changes that belong together go in one `env.DB.batch`, with a `logged(...)` line for anything worth seeing in the history.
   Rules like "not already accepted" belong in the SQL's WHERE, so two requests at once can't both win.
7. Private links for people without an account use `newToken()`. Store only `hashToken(token)`, give them an end date and a way to cancel,
   put them at `/s/<module>/<token>` with their API at `/api/s/<module>/<token>`, and use `limit()` on anything they can send.
   Never put private data (emails, phone numbers, fees, notes) on them unless it's their purpose. Pages say noindex.
8. Money is whole pence or cents (`lib/platform/money.ts`). Days are `YYYY-MM-DD` text. Times are `Date.now()` numbers.
9. No outside services, no new packages (three.js, for the game only, is the one exception), no secrets, no made-up customers, reviews or numbers. Where email or payment would be sent,
   show the text or a link to copy, and say plainly in the screen that nothing was sent.

## Style

Match the existing code: TypeScript, small files, plain names, Tailwind classes, the colours in `app/globals.css`, both light and dark.
Words on screen are plain British English, short, with no jargon. A comment says why, not what.
Every form has labels, every problem is shown, deleting asks first, empty lists say what to do next, and everything works with a keyboard and at 375px wide.
Write the code the feature needs. Never pad: no near-copies, unused options, or files that only pass things along.

## Working beside others

Several people are building at once, on one computer, with one dev server at http://localhost:5173 (already running).

- Don't start, stop or restart servers. Don't run `npm install`, `npm test`, `npm run build`, `tests/reset.mjs`, browsers or git.
- Don't stop any process you didn't start.
- Finish a migration before applying it with `echo y | npm run db:local`. If the database is locked, wait a few seconds and try again.
  Never change a migration after applying it: add another in your block of numbers.
- Check types with `npx tsc --noEmit`. Ignore errors in other people's files; they're being worked on.
- Run your own tests with `node --test tests/platform/x.test.mjs`. Keep each file under a minute; split slow ones and run them side by side.
- Tests can import a `.ts` file directly only if everything it imports is `import type`, because Node runs it as is. Keep sums and rules in files like that.

## Done means

The feature works end to end, types pass in your files, your tests pass, and your report lists honestly what you built, what you tested
with the real result, what's missing, and any shared change you need.
