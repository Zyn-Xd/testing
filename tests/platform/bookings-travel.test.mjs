import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { travelPlaces, travelTimes } from "../../lib/platform/bookings/travel-words.ts";
import { agency } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";

const day = addDays(todayIn("Europe/London"), 20);

test("times and places read well", () => {
  const trip = (part) => ({ starts_on: "2027-05-04", starts_at: "", ends_on: null, ends_at: "", ...part });
  assert.equal(travelTimes(trip()), "4 May 2027");
  assert.equal(travelTimes(trip({ starts_at: "09:15", ends_on: "2027-05-04", ends_at: "11:40" })), "4 May 2027 09:15 to 11:40");
  assert.equal(travelTimes(trip({ ends_on: "2027-05-06" })), "4 May 2027 to 6 May 2027");
  assert.equal(travelPlaces({ kind: "train", place_from: "Leeds", place_to: "Paris" }), "Leeds to Paris");
  assert.equal(travelPlaces({ kind: "stay", place_from: "12 Rue Test", place_to: "x" }), "12 Rue Test");
});

test("travel is saved, shown to the right people and goes with the model", async () => {
  const [me, other] = [await agency(), await agency()];
  const [ada, bea, cleo] = [await me.model("Ada"), await me.model("Bea"), await me.model("Cleo")];
  const id = await me.booking({ title: "Paris shoot", starts_on: day, ends_on: day }, [ada, bea], "confirmed");
  const line = (part) => ({ kind: "train", what: "Eurostar 9014", starts_on: addDays(day, -1), starts_at: "10:24", ends_on: "", ends_at: "13:47", place_from: "London", place_to: "Paris", reference: "SECRET1", model_id: ada, ...part });
  const save = (status, items, call = me.call, from = me) => from.send(status, "PUT", `bookings/${id}/travel`, { items }, call);
  const hotel = line({ kind: "stay", what: "Hotel du Test", model_id: null, reference: "ROOM22", place_from: "12 Rue Test", ends_on: addDays(day, 1) });
  await save(200, [line(), hotel], await me.person("booker"));
  await save(403, [], await me.person("viewer"));
  await save(404, [], other.call, other);
  await save(409, [line({ model_id: cleo })]);
  for (const bad of [{ kind: "boat" }, { what: "" }, { starts_on: "" }, { starts_at: "25:00" }, { ends_on: addDays(day, -5) }]) await save(400, [line(bad)]);

  const sheet = (await me.call("GET", me.page(`bookings/${id}/sheet`))).data;
  assert.ok(sheet.includes("Train: Eurostar 9014") && sheet.includes("London to Paris"));
  assert.ok(!sheet.includes("SECRET1") && !sheet.includes("ROOM22"), "no references on the call sheet");
  const own = async (model) => (await visitor()("GET", (await me.send(201, "POST", `models/${model}/links`, { until: day })).path)).data;
  const [forAda, forBea] = [await own(ada), await own(bea)];
  assert.ok(forAda.includes("SECRET1") && forAda.includes("Hotel du Test"));
  assert.ok(!forBea.includes("Eurostar") && forBea.includes("ROOM22"));

  await me.send(200, "DELETE", `bookings/${id}/models/${ada}`);
  assert.deepEqual(sql("SELECT what FROM booking_travel WHERE job_id = ?", id).map((row) => row.what), ["Hotel du Test"]);
});
