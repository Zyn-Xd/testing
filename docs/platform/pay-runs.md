# Pay runs, credit terms and money reports

The parts of Money that look across many invoices or models. Everything needs the `money` permission. Read `money.md` first: the rounding rule and the database's own rules there still decide.

## Pay runs (`/money/runs`, `pay-runs.ts`)

1. Starting one lists everyone who is owed something, after commission, advances and costs. It begins with what clients have already paid for.
2. Saving makes a draft. Nothing is recorded yet. Its page shows what to look at: no bank details, details new in the last 30 days or changed since the draft was saved, clients who haven't paid, and anyone now owed less.
3. "Mark as paid" makes one ordinary payment for each line, in one batch. If one can't be made, none are.
4. "Undo" deletes those payments, as deleting each by hand would, and it's a draft again. It's refused once someone on it has been erased, because the record of paying them has to stay.

How it stays right:

- A payment has the same id as its line, and the run's version is checked in the same statement. The second of two presses gets a 409.
- `money_payout_new` still refuses more than a model is owed, so a run and a payment by hand can't both pay the same money.
- The database only lets a run become "paid" when every line has its payment, and won't change or delete a paid run.
- A payment deleted by itself afterwards shows as "Deleted since".

## A second person (`approval.ts`, `/money/runs/approval`)

Off to begin with. An owner or manager turns it on, and there have to be two of them. Then someone other than whoever saved a run last has to approve it, before it can be marked as paid or its bank spreadsheet downloaded.

- An approval is for one version of the run. Saving it again, undoing it, or new bank details for anyone on it takes another.
- The database refuses to mark a run as paid without it (`payrun:unapproved`, `payrun:bank`), so new code can't forget. The spreadsheet is only held back in the code.
- Anyone with `money` can take an approval back.
- Turning the rule on or off tells everyone else with `money` and is written in the history. One person can still turn it off alone, so it shows what happened but can't prevent it.
- It doesn't cover payments recorded by hand on a model's page.

## Bank details (`bank.ts`, `bank-rules.ts`)

- In a table of their own, `pay_details`: a name, and either a UK sort code and account number or an IBAN. An IBAN has to pass its built-in check.
- Pages only ever get the last four characters. Full numbers leave the database when someone presses Show, and in a run's spreadsheet. Both write a line in the history first.
- Models add and change their own at `/me/<model>/bank`, with their password. They only see the masked version back.
- When a model changes theirs, everyone with `money` gets a notice that can't be turned off. When the agency changes them, the model gets news. This is a common fraud, so ask the person by phone.
- Numbers are never in history, notices or news. Error messages don't repeat them.
- Not in the workspace's backup, on purpose: a downloaded file is the last place they should be.
- Erasing a model deletes them.

## Reports

| Page | What it adds up |
| --- | --- |
| `/money/tax` | Tax by rate on issued invoices, less credit notes, for up to two years in three-month pieces from the first day chosen. Each paper counts on the day it was issued |
| `/money/models/<id>/year` and `/me/<model>/pay/year` | One model's calendar year, or 6 April to 5 April: owed before, fee, commission, charges, paid, still owed. Models see it when the agency shows pay |
| `/money/bookings`, `/money/bookings/<id>` | Invoiced less credits, less models' shares, mother agencies and expenses |

The tax summary has no tax on expenses, because an expense is one amount with no tax noted. It says so on the page, and that it's to check with an accountant.
A credit note counts on its own day in the tax summary. In a model's year it comes off the job it belongs to, the same as on their statement, so one made later changes an earlier year.

## Credit terms (`credit-terms.ts`)

A client can have a limit, be "on stop" with a reason, or both. It warns before a booking is confirmed and before an invoice is issued, and never blocks. Bookers without `money` are told a client is on stop, but not why or what's owed. `/money/credit` lists everyone, and people over their limit show in To do. Merging clients keeps a stop from either.

## Money off, and invoice numbers

- Each line of a quote or invoice can have a percentage off. It's worked into the price each, rounded once, so tax, commission and credits needed no new rules. `full_price` and `discount` keep what to show on the paper, and a trigger checks they agree.
- The first invoice's number can be chosen in the settings until one has been issued. Quotes and credit notes count from 1.

## Tables

`0150_pay_runs.sql`: `pay_details`, `pay_runs`, `pay_run_lines`. `0191_pay_approval.sql`: `pay_rules`, and who saved and approved a run. `0151_money_terms.sql`: `client_credit`, `money_numbers`, and two columns on `money_lines`.

## API, under `/api/studio/<handle>/money`

| Address | What it does |
| --- | --- |
| `POST runs`, `PUT`, `DELETE runs/<id>` | A draft run |
| `POST runs/<id>/pay`, `POST runs/<id>/undo` | Mark as paid, or take it back |
| `POST`, `DELETE runs/<id>/approve` | Approve a run, or take that back |
| `PUT runs/approval` | Whether runs need a second person (`needed`) |
| `GET runs/<id>/export` | The spreadsheet for the bank |
| `POST`, `DELETE bank/<model>`, `POST bank/<model>/show` | Bank details |
| `GET tax?from=&to=` | The tax summary as a spreadsheet |
| `PUT credit/<client>` | A limit, and on stop |
| `PUT settings/number` | The first invoice's number |

A model uses `POST` and `DELETE /api/studio/me/<model>/bank`.

## Not done

- Sending money. The run is paid at the bank and then marked here.
- A bank's own upload format, such as BACS or SEPA files. The spreadsheet has the details, but banks differ in how they want them. Excel can also drop zeros at the start of an account number if the file is opened and saved.
- Bank accounts that need something else, such as a US routing number.
- Encrypting bank details separately from the rest of the database.
- A second person's approval of payments recorded by hand.
- Tax on expenses, tax by when money was received, and tax on a model's own share.
- Money off in pounds, or off a whole invoice at once.
- The share of a model who was erased no longer shows in what a booking made, because their name was taken off the line. What's left then looks too high.
