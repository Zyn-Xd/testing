# Models' own accounts

Where a model, or a parent of a young one, signs in to see their own work: `/me/<model id>`. Code is in `lib/platform/me`, pages in `app/me`, and the API under `/api/studio/me/<model id>`.

## Who gets in

- An agency invites an email address from the model's page. The link works once, for 14 days, and only for that address (`accounts.ts`). Nothing is sent: the agency copies the link.
- One login can follow several models, with several agencies. `/me` lists them when there's more than one.
- Every page starts with `pageModel(id)` and every route with `requireModel(request, id)`. They give a `Visit`, and everything else is decided from the ids in it. Never take a workspace or a model from the request.
- Archiving the model closes the account at once. Being a member of a workspace gives no way in here, and an account here gives none into a workspace.

## What they see

| Page | What's there | Rules |
| --- | --- | --- |
| Home, Work | Jobs, castings, appointments, deal memos and image permissions | The same loaders as the private link, `/s/model/<token>` |
| Calendar | A month, days they can't work, and a feed for their phone | The feed's address can be replaced |
| Pay | Their statement, by year, and as a spreadsheet | Off until someone with `money` turns it on at `/models/accounts` |
| Profile | Details, measurements and photos, and a way to send new ones | Nothing changes until the agency says yes |
| Costs | Things they paid for and want back | Answered by people with `money` |
| Files | Files the agency shared, ones they sent, and contracts they were asked to sign | A contract needs the signer's email to match the address that was invited, not the one they use now |

They never see notes, fees of others, invoice numbers, or what a client said about them.

## News (`news.ts`)

`model_news` holds short lines for the first page. Add `tellModel` to the same batch as the change. Two things to remember:

- If a model may later lose sight of the thing, pass its id as `about` and call `untell` when that happens. A line left behind would show a file's name or an amount after it was hidden.
- `tellAboutJob` compares with the last line they got, so it can run after any change to a booking and stays quiet when nothing changed for them.

A line is marked new until they've really opened the page. The browser says so (`looked.tsx`), because a page can be loaded before anyone asks for it.

## Offers and answers

Photos wait in `model_offers`. Details and measurements wait in `model_updates`, one of each at a time. The agency answers at `/models/updates` (`lib/platform/models/updates.ts`).

- Accepting reads the change from its own row inside the batch, so what is saved is what was shown.
- Sending again gives a change a new id. An answer to the old one is refused.
- Only the details that were asked for are saved. Anything the agency changed meanwhile stays.
- Names and dates of birth can't be asked for here. Contracts and the rules for under-18s rest on them.

## Costs (`costs.ts`, `lib/platform/money/claims.ts`)

`waiting` → `agreed` or `refused`, and `agreed` → `paid`. "Undo" goes back to `waiting`.

- Agreeing makes one of the agency's expenses, which can be charged on to the booking's client. Undoing deletes it, unless it's on an invoice.
- They're kept apart from the model's statement: this is their own money coming back, not something they earned.
- The receipt is a file marked as money, so people without that permission can't open it. Receipts have their own limit and don't show on the Files page.
