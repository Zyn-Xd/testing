import assert from "node:assert/strict";
import { test } from "node:test";
import { day, moneyWorkspace, sql } from "./money-seed.mjs";

const ok = async (status, request) => {
  const answer = await request;
  assert.equal(answer.status, status, JSON.stringify(answer.data).slice(0, 300));
  return answer.data;
};

test("advances and costs come off what a model is owed", async () => {
  const [me, other] = [await moneyWorkspace(), await moneyWorkspace()];
  const { model } = me.ids;
  const charge = (status, part = {}, who = me) => ok(status, who.send("POST", "charges", { model_id: model, kind: "advance", what: "Rent", amount: 10_000, charged_on: day(), ...part }));
  const pay = (status, amount) => ok(status, me.send("POST", "payouts", { model_id: model, amount, paid_on: day(), note: "" }));
  // An advance can come before any work.
  const { id } = await charge(201);
  assert.match(await ok(200, me.call("GET", me.page(`money/models/${model}`))), /They’ve had too much/);
  await me.issued("invoice", { lines: [me.line({ unit_price: 100_000, model_id: model, commission: 2000 })] });
  await charge(201, { kind: "cost", what: "=Prints", amount: 5_000 });
  await pay(409, 65_001);
  await pay(201, 65_000);
  await pay(409, 1);
  const page = await ok(200, me.call("GET", me.page(`money/models/${model}`)));
  assert.ok(page.includes("£150.00") && page.includes("Cost paid for them") && page.includes("=Prints"));
  assert.ok((await ok(200, me.call("GET", me.page("money/models")))).includes("Test model"));
  const csv = await ok(200, me.call("GET", me.api("money/export/charges")));
  assert.ok(csv.includes("Cost paid for them,'=Prints,50") && csv.includes("Advance,Rent,100"));

  for (const bad of [{ kind: "gift" }, { what: "" }, { amount: 0 }, { amount: 1.5 }, { charged_on: day(3) }]) await charge(400, bad);
  await charge(404, {}, other);
  await ok(404, other.send("DELETE", `charges/${id}`));
  await ok(200, me.send("DELETE", `charges/${id}`));
  await ok(404, me.send("DELETE", `charges/${id}`));
  await pay(201, 10_000);

  // Someone else's advance doesn't hide what this model is owed.
  await me.issued("invoice", { lines: [me.line({ unit_price: 12_345, model_id: model, commission: 0 })] });
  const [{ id: early }] = sql("INSERT INTO models (id, org_id, name, created_at, updated_at) VALUES (lower(hex(randomblob(16))), ?, 'Early', 0, 0) RETURNING id", me.ids.org);
  await charge(201, { model_id: early, amount: 99_900 });
  assert.ok((await ok(200, me.call("GET", me.page("money")))).includes("£123.45"));
});
