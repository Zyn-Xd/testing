import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";
import { ok, publishedSite } from "./site-helper.mjs";
import { addPerson } from "./team-steps.mjs";

const today = todayIn("Europe/London");
const apply = async (me, name) => {
  ok(await visitor()("POST", `/api/m/${me.handle}/apply`, { lang: "en", name, email: "new@example.com", born_on: "2000-01-02", city: "", height: "", phone: "", link: "", message: "", website: "" }), 201);
  return sql("SELECT id FROM applications WHERE name = ? AND org_id = (SELECT id FROM orgs WHERE handle = ?)", name, me.handle)[0].id;
};

test("an application is shortlisted, given a meeting and accepted with the team's note", async () => {
  const [me, other] = [await publishedSite(), await publishedSite()];
  ok(await me.call("PUT", me.api("applications"), { open: true, youngest: 16, intro_en: "", intro_fr: "" }));
  const [noa, max] = [await apply(me, "Noa Field"), await apply(me, "Max Stone")];
  const booker = await addPerson(me, "booker");
  const viewer = await addPerson(me, "viewer");
  const save = async (status, body, call = booker.call, from = me, id = noa) => assert.equal((await call("PUT", from.api(`applications/${id}/progress`), { staff_note: "", ...body })).status, status, JSON.stringify(body));
  await save(200, { stage: "shortlist", staff_note: "Strong walk" });
  await save(400, { stage: "meeting" });
  await save(400, { stage: "meeting", meet_on: today, meet_at: "25:00" });
  await save(400, { stage: "hired" });
  await save(403, { stage: "" }, viewer.call);
  await save(404, { stage: "" }, other.call, other);
  await save(200, { stage: "meeting", meet_on: addDays(today, 2), meet_at: "14:30", meet_place: "The office", staff_note: "Strong walk" });

  const list = async (query) => ok(await booker.call("GET", me.page(`models/applications?${query}`)));
  const meeting = await list("stage=meeting");
  assert.ok(meeting.includes("Noa Field") && !meeting.includes("Max Stone") && meeting.includes("Meeting (1)"));
  const fresh = await list("stage=");
  assert.ok(fresh.includes("Max Stone") && !fresh.includes("Noa Field"));
  const todo = ok(await booker.call("GET", me.page("todo")));
  assert.match(todo, /People to meet[\s\S]*Noa Field[\s\S]*at 14:30/);

  const { model } = ok(await booker.call("PUT", me.api(`applications/${noa}`), { status: "accepted" }));
  assert.match(sql("SELECT notes FROM model_details WHERE model_id = ?", model)[0].notes, /From the application: Strong walk/);
  await save(409, { stage: "shortlist" });
  await save(200, { stage: "meeting", meet_on: addDays(today, 40) }, booker.call, me, max);
  await save(200, { stage: "shortlist" }, booker.call, me, max);
  assert.equal(sql("SELECT meet_on FROM applications WHERE id = ?", max)[0].meet_on, null, "leaving the step forgets the meeting");
  await save(200, { stage: "" }, booker.call, me, max);
  assert.equal(sql("SELECT stage FROM applications WHERE id = ?", max)[0].stage, "", "someone can go back to no step");
});
