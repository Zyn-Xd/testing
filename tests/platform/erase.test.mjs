import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { agency } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";

const password = "a long test password";
const today = todayIn("Europe/London");

/** Every table of the workspace that still has one of these words in it, however it's stored. */
function leftIn(orgId, ...words) {
  const tables = sql("SELECT m.name FROM sqlite_master m WHERE m.type = 'table' AND EXISTS (SELECT 1 FROM pragma_table_info(m.name) c WHERE c.name = 'org_id')").map((table) => table.name);
  return tables.filter((table) => {
    const text = JSON.stringify(sql(`SELECT * FROM ${table} WHERE org_id = ?`, orgId));
    return words.some((word) => text.includes(word));
  });
}
const orgOf = (me) => sql("SELECT id FROM orgs WHERE handle = ?", me.handle)[0].id;

test("an erased model leaves nothing behind but the paperwork", async () => {
  const [me, other] = [await agency(), await agency()];
  const org = orgOf(me);
  const ada = await me.model("Zelda Quill");
  const bea = await me.model("Bea");
  const job = await me.booking({ title: "Coat shoot", starts_on: addDays(today, 3) }, [ada, bea], "option");
  await me.send(200, "POST", `bookings/${job}/status`, { from: "option", to: "confirmed" });
  const { path } = await me.send(201, "POST", `models/${ada}/links`, { until: addDays(today, 30) });
  assert.equal((await visitor()("POST", `/api${path}`, { kind: "travel", startsOn: addDays(today, 9), endsOn: addDays(today, 9), note: "Rome" })).status, 201);
  sql("INSERT INTO model_measurements (model_id, org_id, taken_on, height) VALUES (?, ?, ?, 178)", ada, org, today);
  sql("INSERT INTO applications (id, org_id, name, email, born_on, lang, status, model_id, created_at) VALUES (?, ?, 'Zelda Quill', 'z@example.com', '2000-01-01', 'en', 'accepted', ?, 1)", randomUUID(), org, ada);
  const erase = (status, id, call = me.call, from = me, given = password) => from.send(status, "POST", "erase", { kind: "models", id, password: given }, call);
  await erase(409, ada);
  await me.send(200, "PUT", `models/${ada}/status`, { status: "archived" });
  assert.ok((await me.call("GET", me.page(`models/${ada}`))).data.includes("Erase for good"));
  await erase(403, ada, await me.person("booker"));
  await erase(403, ada, me.call, me, "not the password");
  await erase(404, ada, other.call, other);
  assert.ok(leftIn(org, ada).length > 3);

  // Money that is owed has to be settled first.
  const doc = randomUUID();
  sql("INSERT INTO money_documents (id, org_id, kind, currency, bill_name, net, total, created_at, updated_at) VALUES (?, ?, 'invoice', 'GBP', 'Acme', 5000, 5000, 1, 1)", doc, org);
  sql("INSERT INTO money_lines (id, org_id, document_id, position, description, quantity, unit_price, tax_rate, net, tax, model_id) VALUES (?, ?, ?, 0, 'Work', 100, 5000, 0, 5000, 0, ?)", randomUUID(), org, doc, ada);
  sql("UPDATE money_documents SET state = 'issued', number = 1, issued_on = ?, due_on = ?, version = 2 WHERE id = ?", today, today, doc);
  await erase(409, ada);
  sql("INSERT INTO money_payouts (id, org_id, model_id, model_name, amount, paid_on, created_at) VALUES (?, ?, ?, 'Zelda Quill', 5000, ?, 1)", randomUUID(), org, ada, today);

  await erase(200, ada);
  assert.deepEqual(leftIn(org, ada, "Zelda"), ["money_payouts"]);
  assert.equal(sql("SELECT count(*) AS n FROM money_documents WHERE org_id = ? AND state = 'issued'", org)[0].n, 1);
  assert.deepEqual((await me.read(job)).models.map((model) => model.name), ["Bea"]);
  assert.equal((await visitor()("GET", path)).status, 404);
  for (const page of ["team/history", `bookings/${job}`, "money/models", "reports"]) assert.equal((await me.call("GET", me.page(page))).status, 200, page);
});

test("an erased client goes with everyone merged into it, and its bookings stay", async () => {
  const me = await agency();
  const org = orgOf(me);
  const [keep, twin] = [await me.client("Quillworks"), await me.client("Quillworks Ltd")];
  const job = await me.booking({ title: "Coat shoot", client_id: twin });
  await me.send(200, "POST", `clients/${keep}/merge`, { from: twin });
  await me.send(201, "POST", `clients/${keep}/contacts`, { name: "Jo Quill" });
  const message = randomUUID();
  sql("INSERT INTO site_messages (id, org_id, name, email, message, lang, created_at) VALUES (?, ?, 'Jo Quill', 'jo@example.com', 'Hello', 'en', 1)", message, org);
  sql("INSERT INTO site_enquiries (message_id, org_id, client_id, created_at) VALUES (?, ?, ?, 1)", message, org, keep);
  const erase = (status, id) => me.send(status, "POST", "erase", { kind: "clients", id, password });
  await erase(409, keep);
  await erase(409, twin);
  await me.send(200, "PUT", `clients/${keep}/status`, { status: "archived" });
  await erase(200, keep);
  assert.deepEqual(leftIn(org, keep, twin, "Quill"), []);
  assert.equal((await me.read(job)).client, null);
});
