import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { needsGuardian } from "../../lib/platform/scouting/stages.ts";
import { agency } from "./bookings-helper.mjs";

const today = todayIn("Europe/London");

test("someone known to be under 18 needs a parent or guardian before anyone speaks to them", () => {
  const need = (part, stage = "contacted") => needsGuardian({ born_on: "2010-01-02", guardian_name: "", guardian_contact: "", ...part }, stage, "2010-01-01");
  assert.deepEqual([need(), need({}, "spotted"), need({}, "passed"), need({ born_on: "2010-01-01" }), need({ born_on: null }), need({ guardian_name: "Jo" }), need({ guardian_name: "Jo", guardian_contact: "07000" })], [true, false, false, false, false, true, false]);
});

test("a person goes from spotted to a model, once", async () => {
  const [me, other] = [await agency(), await agency()];
  const viewer = await me.person("viewer");
  const person = { name: "Zed Secret", email: "", phone: "07000 111", social: "@zed", found_at: "Camden", found_by: "Sam", city: "London", born_on: addDays(today, -16 * 365), guardian_name: "", guardian_contact: "", notes: "Tall", next_on: today, next_what: "Call back" };
  const { id } = await me.send(201, "POST", "scouting", person);
  const at = `scouting/${id}`;
  const move = (status, stage, said = "") => me.send(status, "POST", `${at}/move`, { stage, said });
  const page = async (path, call = me.call) => call("GET", me.page(path));

  await me.send(403, "POST", "scouting", person, viewer);
  assert.equal((await page("scouting", viewer)).status, 404);
  assert.ok(!(await page("todo", viewer)).data.includes("Zed") && !(await page("", viewer)).data.includes("/scouting"));
  for (const bad of [{ name: "" }, { email: "nope" }, { born_on: addDays(today, 1) }, { next_on: "soon" }]) await me.send(400, "POST", "scouting", { ...person, ...bad });
  assert.match((await page("todo")).data, /Scouting to follow up[\s\S]*Zed Secret/);
  assert.ok((await page("scouting?words=camden")).data.includes("Zed Secret") && !(await page("scouting?words=paris")).data.includes("Zed Secret"));

  await move(409, "contacted");
  await me.send(200, "PUT", at, { ...person, guardian_name: "Jo Secret", guardian_contact: "07000 222" });
  await move(201, "contacted", "Spoke to Jo");
  await move(400, "contacted");
  await move(400, "signed");
  await me.send(409, "PUT", at, person);
  assert.match((await page(at)).data, /Moved to “Contacted”\. Spoke to Jo/);
  for (const [method, path] of [["PUT", at], ["DELETE", at], ["POST", `${at}/move`], ["POST", `${at}/sign`]]) await other.send(404, method, path, person);

  const tries = await Promise.all([1, 2, 3].map(() => me.call("POST", me.api(`${at}/sign`))));
  assert.deepEqual(tries.map((t) => t.status).sort(), [201, 409, 409]);
  const model = tries.find((t) => t.status === 201).data.id;
  const profile = (await page(`models/${model}`)).data;
  assert.ok(profile.includes("Zed Secret") && profile.includes("07000 111") && profile.includes("Jo Secret") && profile.includes("Under 18"));
  assert.equal((await me.send(200, "GET", "models")).models.length, 1);
  await me.send(409, "PUT", at, person);
});

test("deleting someone leaves nothing about them", async () => {
  const me = await agency();
  const { id } = await me.send(201, "POST", "scouting", { name: "Quill Hidden", notes: "x" });
  await me.send(409, "POST", `scouting/${id}/sign`);
  await me.send(201, "POST", `scouting/${id}/move`, { stage: "passed", said: "Quill said no" });
  await me.send(200, "DELETE", `scouting/${id}`);
  await me.send(404, "DELETE", `scouting/${id}`);
  assert.ok(!JSON.stringify(await me.send(200, "GET", "team/backup")).includes("Quill"));
});
