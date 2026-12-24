import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { memoChanges, memoLines } from "../../lib/platform/bookings/memo.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { visitor } from "./helper.mjs";

const today = todayIn("Europe/London");
const memo = { title: "Coats", client: "Acme", starts_on: "2027-05-04", ends_on: "2027-05-05", location: "Pier 9", call_time: "", usage_media: "Online", usage_territory: "UK", usage_length: "", usage_until: "2028-05-04", currency: "GBP", fee: 100_001, commission: 2000, work: "Two looks", hours: "9 to 5", expenses: "", pay_days: 30, other: "" };

test("a memo says the pay in full and leaves out what is empty", () => {
  const lines = Object.fromEntries(memoLines(memo));
  assert.equal(lines.Fee, "£1,000.01");
  assert.equal(lines["Agency’s commission"], "20%, which is £200.00");
  assert.equal(lines["What you get"], "£800.01 before tax");
  assert.equal(lines["How the pictures are used"], "Online, UK, until 4 May 2028");
  assert.equal(lines["Paid within"], "30 days of the job");
  assert.ok(!("Expenses" in lines) && !("Call time" in lines));
  assert.match(Object.fromEntries(memoLines({ ...memo, usage_media: "", usage_territory: "", usage_until: null }))["How the pictures are used"], /Not agreed yet/);
  assert.deepEqual(memoChanges(memo, memo), []);
  assert.deepEqual(memoChanges(memo, { ...memo, starts_on: "2027-05-05", ends_on: "2027-05-06", fee: 1, usage_until: null }), ["the dates", "the usage", "the fee"]);
});

const words = { work: "Two looks", hours: "9 to 5", expenses: "", pay_days: 30, other: "Bring boots", commission: 2000 };

test("a model reads a memo on their page and answers once", async () => {
  const me = await agency();
  const [ada, bea] = [await me.model("Ada"), await me.model("Bea")];
  const id = await me.booking({ title: "Coat shoot", starts_on: addDays(today, 3), notes: "Difficult client" }, [ada, bea], "confirmed");
  await me.send(200, "PUT", `bookings/${id}/models/${ada}`, { fee: 50_000 });
  await me.send(200, "PUT", `bookings/${id}/models/${bea}`, { fee: 77_700 });
  const link = async (model) => (await me.send(201, "POST", `models/${model}/links`, { until: addDays(today, 30) })).path;
  const [adas, beas] = [await link(ada), await link(bea)];
  const page = async (path) => (await expect(200, visitor(), "GET", path));
  assert.ok(!(await page(adas)).includes("Deal memos"));

  const first = (await me.send(201, "POST", `bookings/${id}/memos`, { model: ada, ...words })).id;
  assert.ok((await page(adas)).includes("£400.00 before tax"));
  for (const hidden of ["777.00", "Difficult"]) assert.ok(!(await page(adas)).includes(hidden), hidden);
  assert.ok(!(await page(beas)).includes("Deal memos"), "another model doesn't see it");
  assert.match((await me.call("GET", me.page("todo"))).data, /Deal memos without a yes/);

  // A second memo replaces the first, which can't be answered any more.
  const second = (await me.send(201, "POST", `bookings/${id}/memos`, { model: ada, ...words, work: "Three looks" })).id;
  const answer = (status, path, body) => expect(status, visitor(), "POST", `/api${path}/answer`, { about: "memo", ...body });
  await answer(409, adas, { id: first, answer: "yes" });
  await answer(409, beas, { id: second, answer: "yes" });
  await answer(400, adas, { id: second, answer: "maybe" });
  await answer(200, adas, { id: second, answer: "yes", note: "Looking forward to it" });
  await answer(409, adas, { id: second, answer: "no" });
  assert.match(await page(adas), /You said yes/);
  assert.ok(!(await me.call("GET", me.page("todo"))).data.includes("Deal memos without a yes"));

  const { people } = await me.send(200, "GET", `bookings/${id}/memos`);
  assert.deepEqual(people.find((p) => p.now.name === "Ada").memos.map((m) => m.state), ["yes", "withdrawn"]);
  const studio = async () => (await me.call("GET", me.page(`bookings/${id}/memos`))).data;
  assert.ok(!(await studio()).includes("The booking has changed since"));
  await me.send(200, "PUT", `bookings/${id}/models/${ada}`, { fee: 60_000 });
  assert.match(await studio(), /The booking has changed since[\s\S]{0,20}the fee/);
  assert.ok((await page(adas)).includes("£400.00 before tax"), "what they agreed to doesn't change");
  await me.send(409, "DELETE", `bookings/${id}/memos/${second}`);
});

test("only people who may see fees write memos, inside their own workspace", async () => {
  const [me, other] = [await agency(), await agency()];
  const ada = await me.model("Ada");
  const id = await me.booking({ title: "Coat shoot", starts_on: addDays(today, 3) }, [ada], "confirmed");
  const post = (status, body, call) => me.send(status, "POST", `bookings/${id}/memos`, { model: ada, ...words, ...body }, call);
  const booker = await me.person("booker");
  await post(403, {}, booker);
  await me.send(403, "GET", `bookings/${id}/memos`, undefined, booker);
  assert.equal((await booker("GET", me.page(`bookings/${id}/memos`))).status, 404);
  await other.send(404, "POST", `bookings/${id}/memos`, { model: ada, ...words });
  await other.send(404, "GET", `bookings/${id}/memos`);
  for (const bad of [{ model: "nobody" }]) await post(404, bad);
  for (const bad of [{ work: "" }, { hours: "" }, { pay_days: -1 }, { pay_days: "30" }, { commission: 10_001 }]) await post(400, bad);
  const memo = (await post(201)).id;
  await other.send(404, "DELETE", `bookings/${id}/memos/${memo}`);
  await me.send(200, "DELETE", `bookings/${id}/memos/${memo}`);
  await me.send(409, "DELETE", `bookings/${id}/memos/${memo}`);
  const undated = await me.booking({ title: "Someday" }, [ada]);
  await me.send(409, "POST", `bookings/${undated}/memos`, { model: ada, ...words });
  await me.send(200, "POST", `bookings/${id}/status`, { from: "confirmed", to: "cancelled", reason: "Rain" });
  await post(409);
});
