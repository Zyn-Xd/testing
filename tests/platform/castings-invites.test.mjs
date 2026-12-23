import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";

const today = todayIn("Europe/London");

test("a model is invited to a casting, answers, and sees nothing private", async () => {
  const [me, other] = [await agency(), await agency()];
  const [ada, bea, client] = [await me.model("Ada"), await me.model("Bea"), await me.client("Secret Brand")];
  const { id } = await me.send(201, "POST", "castings", { title: "Spring lookbook", client_id: client, brief: "Budget is tight", location: "Studio 4", shoot_from: addDays(today, 30), roles: [{ name: "Lead", wanted: 1, needs: "Can ride a horse" }] });
  const role = sql("SELECT id FROM casting_roles WHERE casting_id = ?", id)[0].id;
  await me.send(201, "POST", `castings/${id}/people`, { role_id: role, model_ids: [ada, bea] });
  const person = (model) => sql("SELECT id FROM casting_people WHERE model_id = ?", model)[0].id;
  const invite = (status, people, from = me, call) => from.send(status, "POST", `castings/${id}/invites`, { people }, call);
  await invite(409, [person(ada)]);
  await me.send(200, "PUT", `castings/${id}/status`, { status: "open" });
  const { path } = await me.send(201, "POST", `models/${ada}/links`, { until: addDays(today, 30) });
  const guest = visitor();
  assert.ok(!(await guest("GET", path)).data.includes("Spring lookbook"), "not before the invitation");
  await invite(404, [person(ada)], other);
  await invite(403, [person(ada)], me, await me.person("viewer"));
  assert.equal((await invite(201, [person(ada), "nobody"])).invited, 1);
  await invite(409, [person(ada)]);

  const page = (await guest("GET", path)).data;
  for (const text of ["Spring lookbook", "Studio 4", "Lead", "Can ride a horse", "Can you come?"]) assert.ok(page.includes(text), text);
  for (const text of ["Secret Brand", "Budget is tight", "Bea"]) assert.ok(!page.includes(text), text);
  const answer = (status, body) => expect(status, guest, "POST", `/api${path}/answer`, { about: "casting", ...body });
  await answer(404, { id: person(bea), answer: "yes" });
  await answer(200, { id: person(ada), answer: "yes", note: "After 2pm" });
  assert.match((await me.call("GET", me.page(`castings/${id}`))).data, /Coming[\s\S]*After 2pm/);
  assert.match((await me.call("GET", me.page("team/notices"))).data, /Ada can come to Spring lookbook/);

  await me.send(200, "PUT", `castings/${id}/status`, { status: "closed" });
  assert.ok(!(await guest("GET", path)).data.includes("Spring lookbook"), "gone once it closes");
  await answer(404, { id: person(ada), answer: "no" });
});
