import assert from "node:assert/strict";
import { test } from "node:test";
import { todayIn } from "../../lib/platform/bookings/days.ts";
import { sql } from "./clients-db.mjs";
import { moneyWorkspace } from "./money-seed.mjs";
import { addPerson } from "./team-steps.mjs";

const year = Number(todayIn("Europe/London").slice(0, 4));
const rows = (csv) => csv.replace(/^\ufeff/, "").trim().split("\r\n").map((line) => line.split(","));

test("a year adds up bookings, days, invoices and commission", async () => {
  const me = await moneyWorkspace();
  const read = async (sheet, asked = year) => rows((await me.call("GET", me.api(`reports/${sheet}?year=${asked}`))).data);
  // Four days, one of them in the year before.
  sql("UPDATE jobs SET starts_on = ?, ends_on = ? WHERE id = ?", `${year - 1}-12-31`, `${year}-01-03`, me.ids.job);
  const id = await me.issued("invoice", { lines: [me.line({ model_id: me.ids.model, commission: 2000 }), me.line({ description: "Studio", unit_price: 10_000 })] });
  await me.issued("quote");
  const [, client] = await read("clients");
  assert.deepEqual(client, ["Test client", "1", "600"]);
  const [, model] = await read("models");
  assert.deepEqual(model, ["Test model", "1", "3", "500", "100", "400"]);
  const months = await read("months");
  assert.equal(months.length, 13);
  assert.deepEqual(months[1].slice(0, 3), [`${year}-01`, "1", "3"]);
  assert.equal(months.slice(1).reduce((sum, row) => sum + Number(row[3]), 0), 600);
  assert.deepEqual((await read("models", year - 1))[1], ["Test model", "1", "1", "0", "0", "0"]);

  const lines = me.lines(id);
  const credit = await me.send("POST", `documents/${id}/credit`, { version: 2, reason: "Half a day", lines: [{ line_id: lines[0].id, amount: 25_000 }] });
  if (credit.status < 300) assert.equal((await read("clients"))[1][2], "350");
  else assert.fail(JSON.stringify(credit.data));

  const page = await me.call("GET", me.page(`reports?year=${year}`));
  assert.equal(page.status, 200);
  assert.ok(page.data.includes("Test model") && page.data.includes("Test client"));
});

test("reports are only for people who may see money", async () => {
  const me = await moneyWorkspace();
  const booker = await addPerson(me, "booker");
  assert.equal((await booker.call("GET", me.api("reports/models"))).status, 403);
  assert.equal((await booker.call("GET", me.page("reports"))).status, 404);
  assert.equal((await me.call("GET", me.api("reports/secrets"))).status, 404);
  assert.equal((await me.call("GET", me.page("reports?year=banana"))).status, 200);
});

test("the year says how castings and applications went", async () => {
  const me = await moneyWorkspace();
  const other = await moneyWorkspace();
  const casting = (org) => {
    const [id, role] = [crypto.randomUUID(), crypto.randomUUID()];
    sql("INSERT INTO castings (id, org_id, title, created_at, updated_at) VALUES (?, ?, 'Counted', ?, 0)", id, org, Date.now());
    sql("INSERT INTO casting_roles (id, org_id, casting_id, name, wanted, position) VALUES (?, ?, ?, 'Lead', 1, 0)", role, org, id);
    return [id, role];
  };
  const [id, role] = casting(me.ids.org);
  casting(other.ids.org);
  sql("INSERT INTO casting_people (id, org_id, casting_id, role_id, model_id, stage, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'chosen', 0, 0)", crypto.randomUUID(), me.ids.org, id, role, me.ids.model);
  const page = (await me.call("GET", me.page("reports"))).data;
  assert.ok(page.includes("You ran 1 casting and put models forward 1 time. Clients chose them 1 time, or 100%."));
  assert.ok(!page.includes("applied from your website"));
});
