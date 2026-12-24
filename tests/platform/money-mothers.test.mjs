import assert from "node:assert/strict";
import { test } from "node:test";
import { day, moneyWorkspace, sql } from "./money-seed.mjs";

const ok = async (status, request) => {
  const answer = await request;
  assert.equal(answer.status, status, JSON.stringify(answer.data).slice(0, 300));
  return answer.data;
};
const money = (page) => [...page.matchAll(/£[\d,.]+\d/g)].map((found) => found[0]);

test("a mother agency gets its share without touching the model's", async () => {
  const [me, other] = [await moneyWorkspace(), await moneyWorkspace()];
  const { model } = me.ids;
  const add = async (name) => (await ok(201, me.send("POST", "mothers", { name, email: "", phone: "", notes: "" }))).id;
  const [paris, milan] = [await add("Paris First"), await add("Milan First")];
  const link = (status, id, part = {}, who = me) => ok(status, who.send("POST", `mothers/${id}/models`, { model_id: model, rate: 1000, share_of: "fee", from_on: day(-5), ...part }));
  await link(201, paris);
  await link(409, milan);
  for (const bad of [{ rate: 0 }, { rate: 10_001 }, { share_of: "tax" }, { from_on: "" }]) await link(400, milan, bad);
  await link(404, milan, { model_id: "nobody" });
  await link(404, paris, {}, other);

  const invoice = await me.issued("invoice", { lines: [me.line({ unit_price: 100_005, model_id: model, commission: 2000 })] });
  const page = (id) => ok(200, me.call("GET", me.page(`money/mothers/${id}`)));
  assert.ok(money(await page(paris)).includes("£100.01"), "10% of 1,000.05, half a penny up");
  assert.ok(money(await ok(200, me.call("GET", me.page(`money/models/${model}`)))).includes("£800.04"), "the model still gets 80%");

  const pay = (status, amount, id = paris) => ok(status, me.send("POST", `mothers/${id}/payouts`, { amount, paid_on: day(), note: "" }));
  assert.match(await ok(200, me.call("GET", me.page("money"))), /Owed to mother agencies/);
  assert.match(await ok(200, me.call("GET", me.page("reports"))), /Mother agencies get £100\.01/);
  await pay(409, 10_002);
  const both = await Promise.all([1, 2].map(() => me.send("POST", `mothers/${paris}/payouts`, { amount: 10_001, paid_on: day(), note: "" })));
  assert.deepEqual(both.map((b) => b.status).sort(), [201, 409], "two at once can't pay twice");
  await pay(409, 1, milan);
  await ok(409, me.send("DELETE", `mothers/${paris}`));

  assert.ok((await ok(200, me.call("GET", me.api("money/export/mothers")))).includes("Paris First,100.01"));

  // Ending it keeps what was earned, and another can follow.
  const [row] = sql("SELECT id FROM mother_models WHERE agency_id = ?", paris);
  const end = (status, until) => ok(status, me.send("PUT", `mothers/${paris}/models/${row.id}`, { until }));
  await end(400, day(-6));
  await end(409, day(-1));
  await end(200, day());
  await link(409, milan, { from_on: day() });
  await link(201, milan, { from_on: day(1), share_of: "commission" });
  await end(409, day(2)); // It would run into Milan's.
  assert.ok((await page(paris)).includes("£100.01"));

  // A credit note takes its part back.
  const [line] = me.lines(invoice);
  await ok(201, me.send("POST", `documents/${invoice}/credit`, { lines: [{ line_id: line.id, amount: 50_000 }], reason: "Half a day" }));
  const after = await page(paris);
  assert.ok(after.includes("Paid too much") && money(after).includes("£50.01") && money(after).includes("£50.00"));
  const [payout] = sql("SELECT id FROM mother_payouts WHERE agency_id = ?", paris);
  await ok(404, other.send("DELETE", `mothers/${paris}/payouts/${payout.id}`));
  await ok(200, me.send("DELETE", `mothers/${paris}/payouts/${payout.id}`));
  assert.equal((await other.call("GET", other.page(`money/mothers/${paris}`))).status, 404);
  sql("DELETE FROM mother_models WHERE agency_id = ?", milan);
  await ok(200, me.send("DELETE", `mothers/${milan}`));
  await ok(200, me.send("PUT", `mothers/${paris}`, { name: "Paris Second", email: "hi@example.com", phone: "", notes: "" }));
  assert.ok((await ok(200, me.call("GET", me.page("money/mothers")))).includes("Paris Second"));
});
