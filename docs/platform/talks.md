# Messages in accounts

Conversations between an agency and one model or one client. The agency reads them at `/studio/<handle>/inbox`, the others at `/me/<model>/messages` and `/client/<client>/messages`. Code is in `lib/platform/talks`. Not to be confused with `messages.md`, which is about templates and email you send yourself.

## Rules

- A conversation belongs to one model or one client, never both. Everyone with an account for that model or client shares it, so a parent sees what their child is told.
- Writing to several people makes a conversation with each. None of them can tell who else was written to.
- Only people with an account can be written to, because nobody else could read it.
- On the agency's side everyone with `write` shares the inbox. One marked as money needs `money` too, and at a client it needs "Show invoices".
- People can take back their own message for an hour. Taking back the only one removes the conversation.
- Writing in one that was put away opens it again.

## How it knows what's new

Two rules in the database (`0140_talks.sql`) keep `last_side` and `last_at` on the conversation, so whose turn it is can't drift from what was said. `talk_seen` holds how far each person has read. The browser sends the time of the last message on screen, so one that arrives meanwhile stays new.

An open conversation looks for new messages every 20 seconds while it's in view. The team gets one notice per conversation until somebody reads it, however many messages come.

## Not done

Sending an email when a message arrives, which needs an account with an email company. Files in a message: models send those from Files.
