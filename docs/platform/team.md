# Team and accounts

People, invites, roles, settings, history, announcements and notifications for a workspace, and each person's own account page.

## Pages

| Page | Who | What |
| --- | --- | --- |
| `/studio/<handle>/team` | Everyone | People, roles, leaving. Invites and email addresses only for owners and managers |
| `.../team/news` | Everyone | Announcements. Owners and managers post, change and delete |
| `.../team/branches` | Owners and managers | Offices of one agency, with this year’s figures for each. See `lib/platform/branches.ts` |
| `.../team/notices` | Everyone | Your own notifications |
| `.../team/history` | Owners and managers | The `activity` table, with filters and pages. Its lines can mention money, so others can't see it |
| `.../team/links` | Owners and managers | Every private link that still works, from every module (`links.ts`). Add a new kind of link there |
| `.../team/settings` | Owners and managers | Name, currency, timezone, address. Handing over and deleting are for owners |
| `/s/team/<token>` | Anyone with the link | Accept an invite, or make an account to accept it |
| `/account` | Anyone signed in | Name, email, password, devices, data, deleting the account |

## Tables

`team_invites`, `team_announcements`, `team_notices` (one row for each person told), `branches` (with `branch_id` on `models` and `jobs`), `team_notice_off` (kinds someone turned off: see `notice-kinds.ts`), `account_devices` (names for rows in `user_sessions`)
and `team_guard`, which is always empty: see `lib/platform/team/save.ts`.

## Routes

Under `/api/studio/<handle>/team/`: `members`, `members/<id>`, `owner`, `invites`, `invites/<id>`, `settings`, `settings/address`, `news`, `news/<id>`, `notices`, `notices/choices`, `branches`, `branches/<id>`, `branches/move`, `history`, `history/export` (a spreadsheet of up to 10,000 lines, with the page’s filters).
Under `/api/studio/account/`: the account itself, `email`, `password`, `devices`, `devices/<id>`, `data`.
Under `/api/s/team/<token>`: accept while signed in, and `join` for a new account.

## Rules

Who may change whom is in `rules.ts`. The same facts are checked again in the SQL (`sql.ts`), so two requests at once can't leave a workspace with no owner.
An invite works until it's used, cancelled or ended, and only while the person who made it could still make it.
Password checks before serious changes are counted for each account (20 in 15 minutes) as well as each visitor.
Recovery codes and two-step sign-in are in `codes.ts` (the sums, with no database) and `safety.ts`. Only hashes of recovery codes are kept, and each works once.
An owner can download the whole workspace (`backup.ts`). When you add a table with an `org_id`, put it in `tables.ts`, in one list or the other. A test fails until you do.

## Telling people about something

```ts
import { notify } from "@/lib/platform/team/notify";

await env.DB.batch([
  change,
  logged(member, "confirmed a booking", job.title, job.id),
  notify(member.org.id, { to: "write", except: member.user.id, text: `${job.title} is confirmed.`, path: `bookings/${job.id}` }),
]);
```

`to` is a list of people's ids, or a permission to reach everyone who has it. Use `"money"` for anything that mentions a fee.
`path` is the page inside the workspace. `unreadCount(orgId, userId)` gives the number to show on a menu.

## Not done

- A branch is a label for filtering and figures. It doesn’t limit what anyone can see.
- No email: invite links are copied by hand, email changes aren't confirmed, and a forgotten password needs a recovery code.
- Someone's name stays in history lines about them after they delete their account.
