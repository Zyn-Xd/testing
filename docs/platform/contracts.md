# Contracts

Templates, contracts made from them, private links to sign, and a record of what happened.

This is a tool for keeping and signing text. It isn't legal advice, and it makes no claim that a contract or a typed name is
binding. That depends on the country, the text and the people. The four starting texts are examples for a lawyer to check, and the
screens say so.

## How it works

1. **Templates** are written in a small text format (`lib/platform/contracts/format.ts`): headings, paragraphs, lists, bold and blanks
   such as `{client_name}`. The text is read into data and drawn as React elements, so it can't become HTML. Every save is a new version.
2. **A draft** is made from a template with a client, model and booking. Blanks we know are filled in, and the rest are listed.
   A value typed into a blank can't change the layout.
3. **Sending** needs every blank filled, at least one signer and a last day to sign. It freezes the text (title included) and
   takes its SHA-256. Each signer gets a private link, shown once. No email is sent: staff copy the links.
4. **Signers** read the text, then type their name and tick to agree, or decline with a reason. Once each, in order or all at once.
   One refusal ends the contract. In an ordered contract, someone may decline before their turn.
5. Sent contracts can be cancelled, given a new last day to sign, or copied as new. Drafts can be deleted, sent ones can't.
   Signed ones can't be cancelled.

A link can be used to sign until the last day to sign, and to read a signed copy for 30 days after that. A new link replaces the old one.

## Fees

A contract marked as containing fees looks like it doesn't exist to anyone without the `money` permission: in lists, pages, the API and
the text download. The setting turns itself on when a fee blank has a value, and can't be turned off while it does. A fee blank is one
with a word such as fee, rate, price, payment, deposit or commission in its name. Only people with `money` can fill one.
The workspace history says "A contract with fees" instead of the title. Lines written before the setting was turned on keep the title.

An amount typed straight into the text isn't caught by itself. The editor points it out and asks for the setting to be turned on.
Everyone who signs a contract sees all of it, fees included.

## What is kept as evidence

Kept: the exact text and its fingerprint, who made and sent it, each signer's name as invited and as typed, the times they first opened
it and answered, a reason for declining, and new, replaced and turned-off links. The fingerprint is checked each time the text is shown
to a signer or printed, and again when they sign. If it doesn't match, nobody can sign. Database triggers refuse changes to sent
text, given answers and the record.

Not kept: IP addresses, browser or device details, location, identity documents, or a drawn signature. To stop floods, the shared
`limit()` keeps a salted hash of a visitor's address in the `hits` table. It isn't linked to a contract, and is cleared once it is a
day old, the next time anything uses `limit()`.

What this can't show: who was really holding the link. Anyone it is passed to can sign. "Opened" means the page ran in a browser,
not that someone read it. The fingerprint shows that the text and fingerprint still agree. Someone with full access to the database
could replace both, so for stronger proof keep the printed copy or the fingerprint somewhere else too.

## Tables

`migrations/0060_contracts.sql`: `contract_templates`, `contract_template_versions`, `contract_documents`, `contract_signers` (only a hash of
each link) and `contract_events` (the record).

## Routes

Under `/api/studio/<handle>/contracts`:

| Route | Does |
| --- | --- |
| `templates` GET, POST | List (`q`, `archived`, `page`), add one (`{ starter }` or `{ name, body, fees }`) |
| `templates/<id>` GET, PUT | Read, save the next version (send the `version` you started from) |
| `templates/<id>/archive` POST | Put away or bring back |
| `documents` GET, POST | List (`q`, `status`, `client`, `model`, `job`, `page`), make a draft |
| `documents/<id>` GET, PUT, DELETE | Read, save or delete a draft (send the `revision` you started from) |
| `documents/<id>/send`, `cancel`, `extend`, `copy`, `fees` POST | What they say |
| `documents/<id>/signers/<signer>/link` POST, DELETE | New link, turn off |
| `documents/<id>/text` GET | The exact text as a file |

`/api/s/contracts/<token>` POST takes `open`, `sign` or `decline`. The page is `/s/contracts/<token>`.

Pages: `/studio/<handle>/contracts`, `/new` (also `?template=`, `?client=`, `?model=`, `?job=`), `/<id>`, `/<id>/print`, `/ending`, `/templates`.
Other modules can link to `contracts?model=<id>`, `?client=<id>` or `?job=<id>`.

## Not done

- Sending email and reminders.
- Changing the client, model or booking of a draft: make another one.
- Making PDFs. The final copy prints, and a browser can save it as a PDF.
- Attachments, and signing for a contract made somewhere else.
- Checking who a signer is beyond their link.
