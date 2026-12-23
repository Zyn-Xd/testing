import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";
import { ok, publishedSite } from "./site-helper.mjs";
import { addPerson } from "./team-steps.mjs";

const today = todayIn("Europe/London");

test("a role on the website is applied for, and accepting puts them forward", async () => {
  const me = await publishedSite();
  const { id } = ok(await me.call("POST", me.api("castings"), { title: "Secret client campaign", brief: "Tight budget", location: "Leeds", roles: [{ name: "Runner", wanted: 2, needs: "" }, { name: "Other", wanted: 1, needs: "" }] }), 201);
  const [role, second] = sql("SELECT id FROM casting_roles WHERE casting_id = ? ORDER BY position", id).map((r) => r.id);
  const call = { title_en: "Runners wanted", title_fr: "", words_en: "You run <i>daily</i>.", words_fr: "", closes_on: addDays(today, 10) };
  const save = (part, to = role, who = me.call) => who("PUT", me.api(`castings/${id}/calls/${to}`), { ...call, ...part });
  assert.equal((await save({ closes_on: "2020-01-01" })).status, 400);
  assert.equal((await save({ words_en: "" })).status, 400);
  assert.equal((await save({}, "nothing")).status, 404);
  assert.equal((await save({}, role, (await addPerson(me, "booker")).call)).status, 403);
  assert.equal((await save({}, role, (await publishedSite()).call)).status, 404);
  ok(await save({}));
  const guest = visitor();
  const list = me.url("/castings");
  assert.ok(ok(await guest("GET", list)).includes("We aren’t casting"), "a draft casting isn't public");
  ok(await me.call("PUT", me.api(`castings/${id}/status`), { status: "open" }));
  const page = ok(await guest("GET", list));
  assert.ok(page.includes("Runners wanted") && page.includes("You run &lt;i&gt;daily") && page.includes("Leeds"));
  assert.ok(!page.includes("Secret client") && !page.includes("Tight budget"));
  assert.ok(ok(await guest("GET", me.url())).includes(list), "every page links to it");
  assert.equal((await guest("GET", me.url("/apply"))).status, 404, "the general form is still closed");
  assert.ok(ok(await guest("GET", me.url(`/apply?role=${role}`))).includes("Apply for Runners wanted"));

  const send = (part) => guest("POST", `/api/m/${me.handle}/apply`, { lang: "en", name: "Noa Field", email: "noa@example.com", born_on: "1999-01-02", website: "", ...part });
  assert.equal((await send({})).status, 404);
  assert.equal((await send({ role: second })).status, 404, "a role that isn't advertised");
  ok(await send({ role }), 201);
  const [application] = sql("SELECT id, call_title FROM applications WHERE role_id = ?", role);
  assert.ok(ok(await me.call("GET", me.page("models/applications"))).includes(application.call_title));
  const { model } = ok(await me.call("PUT", me.api(`applications/${application.id}`), { status: "accepted" }));
  assert.deepEqual(sql("SELECT role_id, stage FROM casting_people WHERE model_id = ?", model).map((p) => ({ ...p })), [{ role_id: role, stage: "suggested" }]);

  sql("UPDATE casting_calls SET closes_on = ? WHERE role_id = ?", addDays(today, -1), role);
  assert.ok(!ok(await guest("GET", list)).includes("Runners wanted"));
  assert.equal((await send({ role })).status, 404);
  ok(await me.call("DELETE", me.api(`castings/${id}/calls/${role}`)));
  assert.equal((await me.call("DELETE", me.api(`castings/${id}/calls/${role}`))).status, 404);
});
