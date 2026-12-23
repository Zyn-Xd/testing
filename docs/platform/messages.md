# Messages

Templates for the words an agency writes again and again. Nothing is sent by us: the message opens in the person's own mail app, or they copy it.

- `lib/platform/messages/words.ts`: the gaps such as `{first name}`, filling them, the examples and the mail link. No database, so the page fills a message as someone types.
- `templates.ts`: the workspace's own templates. Saving refuses a gap that its kind of message can never fill.
- `writing.ts`: who a message about a booking, model or client can go to, and what its gaps mean. Fees are never offered, so a booker can't leak one by mistake.

A gap with nothing to put in it stays in the text and is named under the message. Under-18s get a warning to write to their parent or guardian.

Table: `message_templates` (0108). Pages: `/studio/<org>/messages`, `/new`, `/<id>`, `/write?job=|model=|client=`. API: `/api/studio/<org>/messages`, `/<id>`, `/starters`. All need `write`.
