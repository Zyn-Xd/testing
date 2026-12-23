import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { agency } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";

const today = todayIn("Europe/London");

test("a model's earlier work and dates have their own page", async () => {
  const [me, other] = [await agency(), await agency()];
  const [ada, bea, client] = [await me.model("Ada"), await me.model("Bea"), await me.client("Acme Coats")];
  const on = (title, day, models, status) => me.booking({ title, client_id: client, starts_on: addDays(today, day), ends_on: addDays(today, day) }, models, status);
  const old = await on("Old shoot", -9, [ada], "confirmed");
  sql("UPDATE job_models SET fee = 98765 WHERE job_id = ?", old);
  await on("Dropped enquiry", -9, [ada]);
  await on("Next shoot", 9, [ada], "confirmed");
  await on("Someone else’s", -8, [bea], "confirmed");
  await me.send(201, "POST", `models/${ada}/dates`, { kind: "unavailable", startsOn: addDays(today, -30), endsOn: addDays(today, -28), note: "An operation" });
  const at = me.page(`models/${ada}/past`);
  const page = await me.call("GET", at);
  assert.equal(page.status, 200);
  for (const text of ["Old shoot", "Acme Coats", "Not marked as done", "An operation"]) assert.ok(page.data.includes(text), text);
  for (const text of ["Dropped enquiry", "Next shoot", "Someone else’s", "98765", "987.65"]) assert.ok(!page.data.includes(text), text);
  await me.send(200, "POST", `bookings/${old}/status`, { from: "confirmed", to: "done" });
  assert.ok(!(await me.call("GET", at)).data.includes("Not marked as done"));
  const viewer = (await (await me.person("viewer"))("GET", at)).data;
  assert.ok(viewer.includes("Old shoot") && viewer.includes("Unavailable") && !viewer.includes("An operation"), "a reason stays with people who change records");
  assert.equal((await other.call("GET", other.page(`models/${ada}/past`))).status, 404);
});

test("the roster can be put in another order", async () => {
  const me = await agency();
  const ids = {};
  for (const [name, height] of [["Cleo", 170], ["Ada", 181], ["Bea", null]]) {
    ids[name] = await me.model(name);
    if (height) await me.send(200, "PUT", `models/${ids[name]}/measurements`, { takenOn: today, height });
  }
  const order = async (sort) => (await me.send(200, "GET", `models?sort=${sort}`)).models.map(({ name }) => name).join();
  assert.deepEqual([await order(""), await order("newest"), await order("tallest"), await order("shortest")], ["Ada,Bea,Cleo", "Bea,Ada,Cleo", "Ada,Cleo,Bea", "Cleo,Ada,Bea"]);
  await me.send(400, "GET", "models?sort=name%20DESC");
});
