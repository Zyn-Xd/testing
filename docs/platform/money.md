# Money

Quotes, invoices, credit notes, payments, expenses, and what models are owed. Everything here needs the `money` permission.
Pay runs, bank details, credit terms, money off and the money reports are in `pay-runs.md`.
It keeps records. It doesn't move money, send email or give tax advice: rates and wording are whatever the workspace types in.

## The rounding rule

Amounts are whole pence. Each line is rounded once for its price and once for its tax, to the nearest penny, with half a penny going up.
Totals add the rounded lines and aren't rounded again. A credit's tax and a model's share are worked out from what's already rounded, so the parts always add back up to the whole.
It lives in `lib/platform/money/sums.ts`, and the database checks it too. Quantities and percentages are whole hundredths (150 is 1.5, 2000 is 20%).

## How it behaves

- Drafts can be changed or deleted. Issuing gives the next number and fixes the document, with a copy of the business details as they were.
- Quotes, invoices and credit notes each count from 1 in each workspace, with no gaps. The first invoice's number can be chosen until one is issued. The number is worked out in the same SQL statement that issues.
- An issued invoice can be voided if nothing has been paid or credited. Otherwise use a credit note. Credit notes are final.
- A booking or an accepted quote can have one invoice at a time. Voiding it, or deleting the draft, allows another.
- Status comes from the sums and the day: draft, issued, part paid, paid, overdue, void. An invoice credited in full is called "credited".
- A payment can't be more than is owed, and refunds can't be more than was paid. One entered by mistake can be deleted, which is noted in the history.
- Commission comes out of the model's fee. Their share counts from the day the invoice is issued, before tax and after credits. Payments to a model can't be more than they're owed.
- Advances and costs (`charges.ts`) come off what a model is owed. They can go below zero, because an advance comes first. An advance counts as paid out in the monthly figures. A cost doesn't, because the agency's own expense was already recorded.
- Mother agencies (`mothers.ts`) get a share of the fee or of the commission, on invoices issued while their agreement runs. It comes out of the agency's side, and never changes the model's share. The view `mother_earnings` does the sums. Reports say how much of the commission goes to them.
- Rates (`rates.ts`) are a price list. `rate-lines.ts` turns one into a line. A percentage is worked out from the lines at that moment and doesn't follow later changes.
- A client's statement (`client-statement.ts`) lists issued invoices, credit notes, payments and refunds with a running balance, one for each currency. It includes clients merged into this one. Void invoices are left out.
- Who owes what (`/money/owed`) adds up issued invoices by client and by how late they are.
- A late invoice offers a reminder (`reminder.ts`) to change and send from your own mail app. It gets firmer after 30 days, and never mentions charges or the law.
- An expense to charge on can be on one live invoice, and is fixed while it's there.
- An issued invoice can repeat (`repeats.ts`). Nothing runs by itself: on the day it shows in To do, and one press makes the next draft. Costs charged on are left out of copies, because each can be charged once.
- Private links are kept only as a hash, end after 7 to 365 days, and can be cancelled. A quote can be answered once.

## Tables (`migrations/0050_money.sql`)

`money_settings`, `money_documents` (all three kinds), `money_lines`, `money_payments`, `money_expenses`, `money_payouts`, `money_links`, `money_repeats` (0115), `money_charges` (0123), `mother_agencies`, `mother_models` and `mother_payouts` (0124), and `money_rates` (0125).
Two views, `money_invoices` (paid, credited, balance) and `money_earnings` (each model's share), do the sums.
Triggers keep the rules that two requests at once could break. Their messages become words in `lib/platform/money/change.ts`.

## Addresses

Pages under `/studio/<handle>/money`: overview, `invoices`, `quotes`, `documents/<id>`, `expenses`, `owed`, `models`, `models/<id>`, `mothers`, `mothers/<id>`, `rates`, `settings`. Shared documents are at `/s/money/<token>`.

API under `/api/studio/<handle>/money`:

| Address | What it does |
| --- | --- |
| `POST documents` | A draft from lines, or from `from_job` or `from_quote` |
| `PUT`, `DELETE documents/<id>` | Change or delete a draft |
| `POST documents/<id>/<step>` | `issue`, `void`, `answer`, `credit`, `payments`, `links`, `copy`, `repeat-now` |
| `PUT`, `DELETE documents/<id>/repeat` | Send an invoice again every so often, or stop |
| `DELETE payments/<id>`, `links/<id>`, `payouts/<id>` | Take one away |
| `POST expenses`, `PUT`, `DELETE expenses/<id>` | Expenses |
| `POST payouts` | A payment to a model |
| `POST charges`, `DELETE charges/<id>` | An advance to a model, or a cost taken off what they're owed |
| `POST mothers`, `PUT`, `DELETE mothers/<id>` | Mother agencies |
| `POST mothers/<id>/models`, `PUT mothers/<id>/models/<link>` | Which models, and the last day of an agreement |
| `POST mothers/<id>/payouts`, `DELETE mothers/<id>/payouts/<payout>` | Payments to them |
| `POST rates`, `PUT`, `DELETE rates/<id>` | The price list |
| `PUT settings` | Settings |
| `GET export/<sheet>?year=` | CSV: `invoices`, `credits`, `payments`, `expenses`, `payouts`, `charges`, `mothers` |

A client answers a quote with `POST /api/s/money/<token>`.

## Not done

- **Card payments.** They'd need an account with a payment company, its secret key on the server, a page of theirs for typing card details (never ours), and an address where they report payments. That address must check their signature, ignore repeats, and match amounts to invoices. Refunds would go through them too.
- Sending by email. Reminders are written for you, but you send them.
- Lines below zero, and receipt pictures on expenses.
- Tax on the model's own share.
- More than one currency. Documents keep the currency they were made in, but the overview and models’ statements add everything together, so a workspace shouldn't change currency once it has invoices.
