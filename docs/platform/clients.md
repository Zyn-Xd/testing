# Clients

Records of the people and companies who book models: details, contacts, billing, a log of calls, emails and meetings, and follow-ups.

## Pages, under `/studio/<handle>/clients`

| Page | What it does |
| --- | --- |
| `/` | Search by name, email, phone, website or contact. Filter by type, status and tag. 30 to a page |
| `/new`, `/<id>/edit` | Add or change a client |
| `/<id>` | Everything about one client, with its bookings from the shared `jobs` table |
| `/<id>/statement` | What they were invoiced and paid between two days, to print or download. Needs `money`. See `money.md` |
| `/tasks` | Everyone's due and overdue follow-ups, or all open ones. Archived clients are left out |
| `/duplicates` | Clients with the same email, website or name |
| `/<id>/merge` | Find another client, compare the two, merge |
| `/import` | Add clients from a CSV file, after a preview |

## Routes, under `/api/studio/<handle>/clients`

`POST /` · `PUT /<id>` · `PUT /<id>/status` · `PUT /<id>/billing` (money) · `POST /<id>/merge` · `POST /<id>/apart` · `DELETE /apart` · `POST /import` · `GET /export` (read)
`POST /<id>/contacts|log|tasks` · `PUT` and `DELETE /<id>/contacts|log|tasks/<item>`

Everything else needs `write`. Pages read from the database directly.

## Tables

| Table | What it holds |
| --- | --- |
| `client_details` | Type, website, phone, source, notes. A client made by another module may have no row, so join it with LEFT JOIN |
| `client_billing` | Address, tax number, payment terms. Only for people with the `money` permission |
| `client_tags`, `client_contacts`, `client_log`, `client_tasks` | One row for each. At most one contact per client is the main one |
| `client_merges` | `from_id` was merged into `into_id` |
| `client_apart` | Two clients that look alike but were marked as different. `findGroups` never joins them directly |

## Merging, for anyone whose table has a `client_id`

`mergeClients` in `lib/platform/clients/merge.ts` runs one batch: all of it happens, or none.

- It moves contacts, the log, follow-ups, tags, bookings, castings, packages, expenses, contracts, website enquiries, and draft invoices and quotes.
- Blank details on the kept client are filled from the other. Where both have something, the kept client's stays. The old details can be read on the kept client's page.
- **The merged client is not deleted.** It stays in `clients` as archived, with a row in `client_merges`. So `ON DELETE` never fires, and records in other modules still point at a real client.
- It can't be undone, restored, changed or merged again. Its page leads to the kept client.

**A new table with a `client_id` has to choose one of these:**

1. Move them: add one line to `moved` in `mergeClients`, in the same form as the `jobs` line. It joins the same batch. Leave out records that must not change, such as invoices already sent, or the whole merge will fail if your table refuses the change.
2. Leave them, and look the client up through the merge. Chains are kept flat, so one step is always enough:

```sql
SELECT coalesce(g.into_id, x.client_id) AS client_id FROM your_table x LEFT JOIN client_merges g ON g.from_id = x.client_id WHERE x.org_id = ?
```

Issued invoices and quotes are left where they are, because they never change. `lib/platform/reports.ts` finds their client this way.

In a list for picking a client, leave out archived ones. That leaves out merged ones too.

## Import and export

- Reads commas, semicolons or tabs. Up to 1,000 rows and 500,000 characters at a time. Only Name is needed.
- The preview saves nothing. Rows with a problem are always left out. Rows that look like someone already here, or an earlier row, are left out unless asked for.
- Billing columns are skipped for people without `money`, and the preview says so. They are left out of their exports too.
- Export puts an apostrophe before text a spreadsheet would run as a formula. Import takes it off again.
- Only the main contact is exported. Other contacts, the log and follow-ups are not.

## Limits

5,000 clients in a workspace, 50 contacts, 500 follow-ups and 5,000 log entries for each, 20 tags. The client limit is checked only here, not when another module adds one.

## Not done

- No way to delete a client for good, for example when someone asks for their data to be erased.
- No reminders. Follow-ups are only shown on screen.
- If two people change the same client at once, the last one to save wins.
