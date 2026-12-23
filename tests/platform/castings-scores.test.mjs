import assert from "node:assert/strict";
import { test } from "node:test";
import { average, byScore } from "../../lib/platform/castings/rules.ts";
import { agency } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";

test("averages are rounded, and people nobody scored come last", () => {
  const person = (name, ...scores) => ({ name, scores: scores.map((score) => ({ score })) });
  assert.equal(average([]), null);
  assert.equal(average([{ score: 5 }, { score: 4 }, { score: 4 }]), 4.3);
  assert.deepEqual(byScore([person("a"), person("b", 3), person("c", 5, 4), person("d", 3)]).map((p) => p.name), ["c", "b", "d", "a"]);
});

test("each person in the team has one score, and only while the casting is open to changes", async () => {
  const [me, other] = [await agency(), await agency()];
  const ada = await me.model("Ada");
  const { id } = await me.send(201, "POST", "castings", { title: "Autumn", roles: [{ name: "Lead", wanted: 1, needs: "" }] });
  await me.send(201, "POST", `castings/${id}/people`, { role_id: sql("SELECT id FROM casting_roles WHERE casting_id = ?", id)[0].id, model_ids: [ada] });
  const [{ id: person }] = sql("SELECT id FROM casting_people WHERE model_id = ?", ada);
  const [booker, viewer] = [await me.person("booker"), await me.person("viewer")];
  const score = (status, value, call = me.call, from = me) => from.send(status, "PUT", `castings/${id}/people/${person}/score`, { score: value }, call);
  await score(200, 2);
  await score(200, 5);
  await score(200, 4, booker);
  await score(403, 5, viewer);
  await score(404, 5, other.call, other);
  for (const bad of [0, 6, 2.5, "x"]) await score(400, bad);
  const read = async () => (await me.send(200, "GET", `castings/${id}`)).people[0].scores;
  assert.deepEqual((await read()).map((s) => s.score).sort(), [4, 5]);
  const page = (await viewer("GET", me.page(`castings/${id}`))).data;
  assert.ok(page.includes("Ada’s scores: 4.5 out of 5") && !page.includes("Your score for Ada"));
  await score(200, null);
  assert.deepEqual((await read()).map((s) => s.score), [4]);
  await me.send(200, "PUT", `castings/${id}/status`, { status: "open" });
  await me.send(200, "PUT", `castings/${id}/status`, { status: "closed" });
  await score(409, 3);
  const { path } = await me.send(201, "POST", `models/${ada}/links`, { until: new Date(Date.now() + 864e5).toISOString().slice(0, 10) });
  assert.ok(!(await me.call("GET", path)).data.includes("of 5"), "a model never sees scores");
});
