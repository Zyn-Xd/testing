import assert from "node:assert/strict";
import { test } from "node:test";
import { nextTurn } from "../../lib/platform/money/turns.ts";
import { addPerson } from "./team-steps.mjs";
import { day, moneyWorkspace, sql } from "./money-seed.mjs";

const ok = async (expected, request) => {
  const answer = await request;
  assert.equal(answer.status, expected, JSON.stringify(answer.data).slice(0, 300));
  return answer.data;
};

test("the day comes round on the same date, or the last of a short month", () => {
  const year = [];
  for (let on = "2027-01-31"; year.length < 4; on = nextTurn(on, 1, 31)) year.push(on);
  assert.deepEqual(year, ["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
  assert.equal(nextTurn("2028-02-29", 12, 29), "2029-02-28");
  assert.equal(nextTurn("2027-11-15", 3, 15), "2028-02-15");
});

test("an invoice is copied without its costs, number or dates", async () => {
  const [me, other] = [await moneyWorkspace(), await moneyWorkspace()];
  const { id: cost } = await ok(201, me.send("POST", "expenses", { spent_on: day(), category: "Travel", supplier: "", description: "Taxi", amount: 900, rebill: true, client_id: me.ids.client, job_id: null }));
  const id = await me.issued("invoice", { terms: "Thirty days", lines: [me.line({ model_id: me.ids.model, commission: 2000 }), me.line({ description: "Taxi", unit_price: 900, expense_id: cost })] });
  await ok(404, other.send("POST", `documents/${id}/copy`, {}));
  await ok(403, (await addPerson(me, "booker")).call("POST", me.api(`money/documents/${id}/copy`), {}));
  const copy = (await ok(201, me.send("POST", `documents/${id}/copy`, {}))).id;
  const { state, number, due_on, issued_on, terms, total } = me.doc(copy);
  assert.deepEqual([state, number, due_on, issued_on, terms, total], ["draft", null, null, null, "Thirty days", 60_000]);
  assert.deepEqual(me.lines(copy).map((line) => [line.model_id, line.commission, line.expense_id]), [[me.ids.model, 2000, null]]);
  sql("UPDATE orgs SET currency = 'EUR' WHERE id = ?", me.ids.org);
  await ok(409, me.send("POST", `documents/${id}/copy`, {}));
});

test("a repeating invoice is asked for on its day and made once", async () => {
  const me = await moneyWorkspace();
  const id = await me.issued();
  const repeat = (status, body) => ok(status, me.send("PUT", `documents/${id}/repeat`, body));
  await repeat(400, { every: 2, next_on: day(5) });
  await repeat(400, { every: 1, next_on: day(-5) });
  await ok(409, me.send("PUT", `documents/${await me.draft()}/repeat`, { every: 1, next_on: day(5) }));
  await repeat(200, { every: 1, next_on: day(5) });
  await ok(409, me.send("POST", `documents/${id}/repeat-now`, {}));
  const todo = async () => (await ok(200, me.call("GET", me.page("todo")))).includes("Invoices to send again");
  assert.equal(await todo(), false);
  await repeat(200, { every: 1, next_on: day() });
  assert.equal(await todo(), true);
  assert.ok((await ok(200, me.call("GET", me.page(`money/documents/${id}`)))).includes("Make the next one"));
  const count = () => sql("SELECT count(*) AS n FROM money_documents WHERE org_id = ?", me.ids.org)[0].n;
  const before = count();
  const answers = await Promise.all(Array.from({ length: 4 }, () => me.send("POST", `documents/${id}/repeat-now`, {})));
  assert.deepEqual(answers.map((answer) => answer.status).sort(), [201, 409, 409, 409]);
  assert.deepEqual([count() - before, sql("SELECT next_on FROM money_repeats WHERE invoice_id = ?", id)[0].next_on], [1, nextTurn(day(), 1, Number(day().slice(8)))]);
  assert.equal(await todo(), false);
  await ok(200, me.send("DELETE", `documents/${id}/repeat`));
  await ok(409, me.send("DELETE", `documents/${id}/repeat`));
});
