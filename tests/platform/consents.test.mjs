import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { consentState } from "../../lib/platform/models/consent-words.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { visitor } from "./helper.mjs";

const today = todayIn("Europe/London");

test("only an agreed, current permission counts as yes", () => {
  const state = (part) => consentState({ answer: "yes", ended_at: null, from_on: "2027-01-01", until: "2027-12-31", ...part }, "2027-06-01");
  assert.deepEqual([state(), state({ from_on: "2027-06-02" }), state({ until: "2027-05-31" }), state({ ended_at: 1 }), state({ answer: "no" }), state({ answer: null }), state({ answer: null, until: "2027-05-31" })], ["yes", "later", "over", "ended", "no", "waiting", "over"]);
  assert.equal(state({ from_on: "2027-06-01", until: "2027-06-01" }), "yes");
});

test("a model agrees to a use of their image, and can take it back", async () => {
  const [me, other] = [await agency(), await agency()];
  const [ada, bea] = [await me.model("Ada"), await me.model("Bea")];
  const at = `models/${ada}/consents`;
  const ask = (status, part = {}, call) => me.send(status, "POST", at, { kind: "copy", who: "Acme", what: "Autumn coats", pay: "£400 each", from_on: today, until: addDays(today, 20), ...part }, call);
  const [adas, beas] = await Promise.all([ada, bea].map(async (id) => (await me.send(201, "POST", `models/${id}/links`, { until: addDays(today, 30) })).path));
  const answer = (status, path, id, given, note = "") => expect(status, visitor(), "POST", `/api${path}/answer`, { about: "consent", id, answer: given, note });
  const own = (path) => expect(200, visitor(), "GET", path);
  const studio = async () => (await me.call("GET", me.page(at))).data;

  await ask(403, {}, await me.person("booker"));
  for (const bad of [{ kind: "clone" }, { who: "" }, { what: "" }, { pay: "" }, { until: addDays(today, -1), from_on: addDays(today, -2) }, { from_on: addDays(today, 30) }]) await ask(400, bad);
  await other.send(404, "POST", at, { kind: "copy", who: "x", what: "x", pay: "x", from_on: today, until: today });
  const { id } = await ask(201);
  assert.ok((await own(adas)).includes("Autumn coats") && !(await own(beas)).includes("Autumn coats"));
  assert.match(await studio(), /Waiting for an answer/);
  await answer(409, beas, id, "yes");
  await answer(200, adas, id, "yes", "Website only");
  await answer(409, adas, id, "yes");
  assert.match(await studio(), /Agreed<[\s\S]*Website only/);
  assert.match((await me.call("GET", me.page("todo"))).data, /Image permissions running out/);
  await me.send(409, "DELETE", `${at}/${id}`);
  await answer(200, adas, id, "no", "Changed my mind");
  await answer(409, adas, id, "yes");
  assert.match(await studio(), /Taken back<[\s\S]*Changed my mind/);
  assert.ok(!(await own(adas)).includes("Autumn coats"));
  assert.ok(!(await me.call("GET", me.page("todo"))).data.includes("Image permissions running out"));

  const refused = (await ask(201, { what: "Winter hats" })).id;
  await answer(200, adas, refused, "no");
  await answer(409, adas, refused, "yes");
  const dropped = (await ask(201)).id;
  await other.send(404, "DELETE", `${at}/${dropped}`);
  await me.send(200, "DELETE", `${at}/${dropped}`);
  await me.send(404, "DELETE", `${at}/${dropped}`);
});
