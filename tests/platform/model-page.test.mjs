import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";

const today = todayIn("Europe/London");

test("a model sees their own work by link, without fees, private notes or other people's jobs", async () => {
  const me = await agency();
  const [ada, bea, client] = [await me.model("Ada"), await me.model("Bea"), await me.client("Acme")];
  const day = addDays(today, 10);
  const id = await me.booking({ title: "Coat shoot", client_id: client, starts_on: day, location: "Pier 9", call_time: "07:30", notes: "She is difficult", sheet_notes: "Bring boots" }, [ada], "confirmed");
  await me.send(200, "PUT", `bookings/${id}/schedule`, { items: [{ day, time: "09:00", what: "Hair and make-up", place: "Van" }] });
  sql("UPDATE job_models SET fee = 98765 WHERE job_id = ?", id);
  await me.booking({ title: "Maybe shoot", starts_on: addDays(today, 20), location: "Secret place" }, [ada], "option");
  await me.booking({ title: "Raw enquiry", starts_on: day }, [ada]);
  await me.booking({ title: "Beas shoot", starts_on: day }, [bea], "confirmed");
  await me.send(201, "POST", `models/${ada}/dates`, { kind: "unavailable", startsOn: day, endsOn: day, note: "Staff reason" });
  const { path } = await me.send(201, "POST", `models/${ada}/links`, { until: addDays(today, 30) });
  const guest = visitor();
  const page = await guest("GET", path);
  assert.equal(page.status, 200);
  for (const text of ["Coat shoot", "Acme", "Pier 9", "07:30", "Bring boots", "Hair and make-up", "Maybe shoot", "On hold"]) assert.ok(page.data.includes(text), text);
  for (const text of ["98765", "987.65", "difficult", "Raw enquiry", "Beas shoot", "Staff reason", "Secret place"]) assert.ok(!page.data.includes(text), text);
  assert.match(page.data, /noindex/);

  const own = `/api${path}`;
  const mine = (await expect(201, guest, "POST", own, { kind: "unavailable", startsOn: day, endsOn: day, note: "Exam day" })).id;
  assert.ok((await guest("GET", path)).data.includes("Exam day"));
  const [staff] = sql("SELECT id FROM model_dates WHERE model_id = ? AND by_model = 0", ada);
  await expect(404, guest, "DELETE", own, { id: staff.id });
  await expect(200, guest, "DELETE", own, { id: mine });
  await expect(400, guest, "POST", own, { kind: "unavailable", startsOn: "2020-01-01", endsOn: "2020-01-02", note: "Old" });
  const colleague = await me.person("booker");
  await expect(201, guest, "POST", own, { kind: "travel", startsOn: day, endsOn: day, note: "Paris" });
  assert.match((await colleague("GET", me.page("team/notices"))).data, /Ada added dates/);
});

test("a model answers a job, staff see it, and it stops counting when the dates change", async () => {
  const me = await agency();
  const [ada, bea] = [await me.model("Ada"), await me.model("Bea")];
  const day = addDays(today, 10);
  const id = await me.booking({ title: "Coat shoot", starts_on: day }, [ada], "option");
  const beas = await me.booking({ title: "Beas shoot", starts_on: day }, [bea], "option");
  const enquiry = await me.booking({ title: "Raw", starts_on: day }, [ada]);
  const { path } = await me.send(201, "POST", `models/${ada}/links`, { until: addDays(today, 30) });
  const guest = visitor();
  const answer = (status, body) => expect(status, guest, "POST", `/api${path}/answer`, body);
  await answer(200, { id, answer: "no", note: "Exam that day" });
  assert.ok((await guest("GET", path)).data.includes("You said no"));
  assert.match((await me.call("GET", me.page(`bookings/${id}`))).data, /Said they can’t[\s\S]*Exam that day/);
  assert.match((await me.call("GET", me.page("team/notices"))).data, /Ada said they can’t work/);
  await answer(200, { id, answer: "yes", note: "" });
  assert.equal((await me.read(id)).models[0].answer, "yes");
  for (const wrong of [beas, enquiry, "nothing"]) await answer(404, { id: wrong, answer: "yes" });
  await answer(400, { id, answer: "perhaps" });
  sql("UPDATE jobs SET starts_on = ? WHERE id = ?", addDays(day, 1), id);
  assert.equal((await me.read(id)).models[0].answer, null);
  assert.ok((await guest("GET", path)).data.includes("Can you do this?"));
});

test("model links end, can be cancelled, and stay in their workspace", async () => {
  const me = await agency();
  const ada = await me.model("Ada");
  const make = async () => (await me.send(201, "POST", `models/${ada}/links`, { until: today })).path;
  const [first, second] = [await make(), await make()];
  const guest = visitor();
  const links = sql("SELECT id FROM model_links WHERE model_id = ? ORDER BY created_at", ada);
  const other = await agency();
  await other.send(404, "DELETE", `models/${ada}/links/${links[0].id}`);
  await other.send(404, "POST", `models/${ada}/links`, { until: today });
  await me.send(403, "POST", `models/${ada}/links`, { until: today }, await me.person("viewer"));
  await me.send(200, "DELETE", `models/${ada}/links/${links[0].id}`);
  await me.send(404, "DELETE", `models/${ada}/links/${links[0].id}`);
  assert.equal((await guest("GET", first)).status, 404);
  assert.equal((await guest("GET", second)).status, 200);
  sql("UPDATE models SET status = 'archived' WHERE id = ?", ada);
  assert.equal((await guest("GET", second)).status, 404);
  await me.send(409, "POST", `models/${ada}/links`, { until: today });
  assert.equal((await guest("GET", "/s/models/nonsense")).status, 404);
});
