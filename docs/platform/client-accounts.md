# Clients' own accounts

Where someone at a client signs in to follow their bookings: `/client/<client id>`. Code is in `lib/platform/client-area`, pages in `app/client`, and the API under `/api/studio/as/<client id>`.

## Who gets in

- The agency invites an email address from the client's page. The link works once, for 14 days, and only for that address (`accounts.ts`). Nothing is sent: the agency copies the link.
- Several people at a client can each have an account, up to 12. One login can follow several clients, and can also be a model or a member of a workspace. `/studio` then offers each.
- Every page starts with `pageClient(id)` and every route with `requireClient(request, id)`. They give a `ClientVisit`, and everything else is decided from the ids in it. Never take a workspace or a client from the request.
- Archiving the client closes its accounts at once. Merging moves them to the client that stays.

## What they see

| Page | What's there | Rules |
| --- | --- | --- |
| Models for you | Packages, with a yes, maybe or no and a comment | Only once the agency presses "Show it in their account". Each person answers for themselves |
| Bookings | Options, confirmed, done, and cancelled ones they knew about | An enquiry is the agency's own note, so it's hidden. No travel, packing list or notes for models |
| Requests | What they asked for, and the answer | A budget shows to the person who typed it and to people who see money |
| Papers | Quotes, invoices, credit notes and a statement | Only for people with "Show invoices" on, which needs the `money` permission to change. Drafts and voided papers never show |
| Papers | Contracts they were asked to sign | The signer's email has to match the address that was invited, not the one they use now (`lib/platform/contracts/own.ts`) |

They never see what models are paid, commission, the agency's notes or other clients.

## Packages

Answers hang on a row in `package_links`. A person with an account gets a row of their own whose `hash` is `account:<package>:<user>`. No real link's hash has a colon in it, so it can't be opened by address. Giving a package to another client hides it until someone shows it again.

## Requests (`asks.ts`, `lib/platform/clients/asks.ts`)

Asking never changes a booking.

- A new booking is answered at `/clients/asks`. Agreeing makes an enquiry, with the models that person said yes to in the set they picked. The budget stays on the request, because a booking's notes can be read by people who don't see fees.
- "Please confirm" and "We don't need it" are about dates on hold. A rule in the database settles them when the booking stops being an option, wherever that happens. So there's no second button to agree, and the two can't disagree.
- Only one question at a time can wait about the same booking.
