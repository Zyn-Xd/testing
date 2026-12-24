import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { stillOpen } from "../../lib/platform/tests/words.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { visitor } from "./helper.mjs";

const today = todayIn("Europe/London");

test("what is still open before a test", () => {
  const shoot = { status: "planned", use_agreed: "Portfolio", chaperone: "", models: [{ id: "a", name: "A", minor: false }], people: [{ id: "p" }] };
  assert.deepEqual(stillOpen(shoot), []);
  assert.equal(stillOpen({ ...shoot, use_agreed: "", models: [], people: [] }).length, 3);
  assert.match(stillOpen({ ...shoot, models: [{ id: "a", name: "A", minor: true }] })[0], /under 18/);
  assert.deepEqual(stillOpen({ ...shoot, chaperone: "Their mother", models: [{ id: "a", name: "A", minor: true }] }), []);
  assert.deepEqual(stillOpen({ ...shoot, status: "cancelled", models: [] }), []);
});

test("a test shoot is planned, shown to its models and followed up", async () => {
  const [me, other] = [await agency(), await agency()];
  const [ada, bea, theirs] = [await me.model("Ada"), await me.model("Bea"), await other.model("Stranger")];
  const [viewer, booker] = [await me.person("viewer"), await me.person("booker")];
  const sam = { name: "Sam Lens", craft: "photographer", email: "sam@example.com", phone: "", link: "https://example.com", city: "Leeds", notes: "Slow to reply" };
  const { id: person } = await me.send(201, "POST", "creatives", sam, booker);
  for (const bad of [{ name: "" }, { craft: "wizard" }, { link: "javascript:alert(1)" }, { email: "x" }]) await me.send(400, "POST", "creatives", { ...sam, ...bad });
  await me.send(403, "POST", "creatives", sam, viewer);

  const shoot = { title: "Window light", day: addDays(today, 3), call_time: "10:00", place: "Studio 4", use_agreed: "", chaperone: "", for_models: "Bring jeans", notes: "Secret note", pictures_due: "", models: [ada], people: [] };
  const { id } = await me.send(201, "POST", "tests", shoot, booker);
  const put = (status, part) => me.send(status, "PUT", `tests/${id}`, { ...shoot, ...part });
  for (const bad of [{ title: "" }, { day: "" }, { call_time: "25:00" }, { status: "done" }, { pictures_due: today }, { models: "x" }]) await put(400, bad);
  await put(404, { models: [theirs] });
  await put(404, { people: ["nobody"] });
  const see = async (path, call = me.call) => (await call("GET", me.page(path))).data;
  assert.match(await see("todo"), /Test shoots to settle/);
  await put(200, { use_agreed: "Portfolio only", people: [person] });
  assert.ok(!(await see("todo")).includes("Test shoots to settle"));

  const page = await see(`tests/${id}`, viewer);
  assert.ok(page.includes("Sam Lens") && !page.includes("Secret note") && !page.includes("Change it"));
  const people = await see("tests/people", viewer);
  assert.ok(people.includes("Sam Lens") && !people.includes("sam@example.com") && !people.includes("Slow to reply"));

  const own = async (model) => expect(200, visitor(), "GET", (await me.send(201, "POST", `models/${model}/links`, { until: addDays(today, 30) })).path);
  const adas = await own(ada);
  for (const shown of ["Window light", "Portfolio only", "Sam Lens", "Bring jeans"]) assert.ok(adas.includes(shown), shown);
  for (const hidden of ["Secret note", "sam@example.com"]) assert.ok(!adas.includes(hidden), hidden);
  assert.ok(!(await own(bea)).includes("Window light"));

  await put(200, { day: addDays(today, -9), pictures_due: addDays(today, -1), status: "done", people: [person] });
  assert.match(await see("todo"), /Test pictures still to come/);
  assert.ok((await see("tests?show=earlier")).includes("Pictures are late") && !(await see("tests")).includes("Window light"));
  assert.match((await see("tests/people")).replaceAll("<!-- -->", ""), /1 test done/);
  await put(200, { day: addDays(today, -9), pictures_due: addDays(today, -1), pictures_in: today, status: "done", people: [person] });
  assert.ok(!(await see("todo")).includes("Test pictures still to come"));

  for (const [method, path] of [["PUT", `tests/${id}`], ["DELETE", `tests/${id}`], ["PUT", `creatives/${person}`], ["DELETE", `creatives/${person}`]]) await other.send(404, method, path, path.startsWith("c") ? sam : { ...shoot, models: [], people: [] });
  assert.equal((await other.call("GET", other.page(`tests/${id}`))).status, 404);
  await me.send(200, "DELETE", `creatives/${person}`);
  assert.ok(!(await see(`tests/${id}`)).includes("<b class=\"font-semibold\">Sam Lens"));
  await me.send(200, "DELETE", `tests/${id}`);
  await me.send(404, "DELETE", `tests/${id}`);
});
