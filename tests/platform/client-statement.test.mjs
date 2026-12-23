import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays } from "../../lib/platform/bookings/days.ts";
import { day, moneyWorkspace, sql } from "./money-seed.mjs";

test("a statement adds up, keeps to its dates, and follows merged clients", async () => {
  const me = await moneyWorkspace();
  const invoice = await me.issued(); // £500 and 20% tax.
  await me.draft();
  assert.equal((await me.send("POST", `documents/${invoice}/payments`, { kind: "payment", amount: 10_000, paid_on: day(), method: "Cash", note: "" })).status, 201);
  const path = (client, query = "") => me.api(`clients/${client}/statement${query}`);
  const csv = async (client, query) => String((await me.call("GET", path(client, query))).data).trim().split("\r\n").map((row) => row.split(","));
  const rows = await csv(me.ids.client);
  assert.deepEqual(rows.slice(1).map((r) => r.slice(1)), [["Balance before", "GBP", "", "0"], ["Invoice INV-0001", "GBP", "600", "600"], ["Payment for INV-0001", "GBP", "-100", "500"], ["Balance", "GBP", "", "500"]]);
  const page = await me.call("GET", me.page(`clients/${me.ids.client}/statement`));
  assert.equal(page.status, 200);
  assert.ok(page.data.includes("Still to pay: ") && page.data.includes("£500"));

  const later = await csv(me.ids.client, `?from=${addDays(day(), -400)}&to=${addDays(day(), -300)}`);
  assert.equal(later.length, 1, "nothing before the invoice");

  const { id: kept } = (await me.call("POST", me.api("clients"), { name: "Kept client", type: "brand" })).data;
  assert.equal((await csv(kept)).length, 1);
  sql("INSERT INTO client_merges (from_id, into_id, org_id, created_at) SELECT ?, ?, org_id, 0 FROM clients WHERE id = ?", me.ids.client, kept, kept);
  assert.equal((await csv(kept)).at(-1).at(-1), "500", "the merged client's invoices are here");

  const other = await moneyWorkspace();
  assert.equal((await other.call("GET", other.api(`clients/${kept}/statement`))).status, 404);
  assert.equal((await other.call("GET", path(kept))).status, 404);
});
