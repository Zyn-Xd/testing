# Training

Guides an agency writes for its models, and a development plan for each of them. The agency works at `/studio/<handle>/training`, the model reads at `/me/<model>/training`. A parent or guardian with an account sees the same as the model. Code is in `lib/platform/training`.

## Guides

- A guide has lessons in order, each made of blocks: heading, words, list, tip, picture, link, checklist. All of it is plain text. Links only go to ordinary web pages and open in a new tab.
- `draft`, `published` or `archived`. Models only see published guides, and only lessons with something in them. Taking a guide back hides it and keeps how far they got.
- Eight starter guides are in `starters.ts`. They're added as drafts, to be read and changed first.
- A guide someone has read part of can't be deleted, only archived.
- Pictures go through the same check and size limit as model photos. Up to 200 in all guides together.

## Questions

Answers are marked on the server (`markTry`), and only then does the page learn which are right. A question counts when every right answer is ticked and no wrong one. There is no pass mark: sending answers finishes the lesson. The best result is kept, compared as a fraction because the number of questions can change.

## Who has what

- `training_given` is one guide given to one model. Give it to people, a tag, a website board or everyone. "Every new model" is a rule in the database (`training_new_model`), because models are added in several places.
- `finished_at` is set once everything is read and never taken off by an edit. A lesson's `changed_at` is compared with when it was read, which is how "Changed since" works. Reordering doesn't count as a change, but a spelling fix does.
- The page sends the version that was on screen, so nobody is noted as having read words that changed while they were reading.
- Guides past their day show in To do for models with an account. Reminders are at most one a day, in the model's account.

## Plan

| What | Who sees it |
| --- | --- |
| Goals | The model, always |
| Notes from the agency | The team, and the model once shared |
| Notes from the model | Both. Only the writer can delete one |
| Levels, 1 to 5, with history | The team, and the model if turned on for them |
| Feedback after a job or casting | The team, and the model once shared, with the name of the job or casting |

Who can do what: everyone in the team can read guides. Changing them, and seeing progress or plans, needs `write`.

## Tables

`0180` guides, lessons, blocks, pictures, questions and answers. `0181` who has what, what they read, ticks. `0182` plans. Everything goes with the model or the workspace. Pictures are left out of the backup.

## Not done

- Films or files inside a lesson. Use a link.
- Email when a guide is given, which needs an account with an email company.
- Guides in more than one language.
- Telling models about a change to a guide they finished, other than on the Training pages.
