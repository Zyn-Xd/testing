import assert from "node:assert/strict";
import { test } from "node:test";
import { clashes } from "../../lib/platform/appointments/clashes.ts";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { visitor } from "./helper.mjs";

const today = todayIn("Europe/London");

test("appointments that run into each other are pointed out", () => {
  const at = (id, starts, ends = "", part = {}) => ({ id, model_id: "a", day: "2027-05-04", starts, ends, result: "", ...part });
  const first = at("1", "10:00", "11:00");
  const count = (...others) => clashes(first, [first, ...others], []).length;
  assert.deepEqual([count(at("2", "10:59")), count(at("2", "11:00")), count(at("2", "09:30")), count(at("2", "09:31")), count(at("2", "10:30", "", { model_id: "b" })), count(at("2", "10:30", "", { day: "2027-05-05" })), count(at("2", "10:30", "", { result: "cancelled" }))], [1, 0, 0, 1, 0, 0, 0]);
  const taken = [{ model_id: "a", from_on: "2027-05-01", until: "2027-05-04", what: "Booked for Coats" }, { model_id: "b", from_on: "2027-05-01", until: "2027-05-04", what: "Away" }];
  assert.deepEqual(clashes(first, [first], taken), ["Booked for Coats"]);
  assert.deepEqual(clashes({ ...first, result: "went" }, [first], taken), []);
});

test("a round of go-sees is added in one go, seen by each model and followed up", async () => {
  const [me, other] = [await agency(), await agency()];
  const [ada, bea, client, theirs] = [await me.model("Ada"), await me.model("Bea"), await me.client("Acme"), await other.model("Stranger")];
  const [viewer, booker] = [await me.person("viewer"), await me.person("booker")];
  const visit = { kind: "go-see", client_id: client, day: today, starts: "10:00", ends: "", place: "1 High Street", meet: "Jo", for_model: "Bring heels", models: [ada, bea] };
  const add = (status, part = {}, call) => me.send(status, "POST", "appointments", { ...visit, ...part }, call);
  assert.equal((await add(201, {}, booker)).added, 2);
  await add(403, {}, viewer);
  for (const bad of [{ kind: "party" }, { day: "" }, { starts: "" }, { ends: "09:00" }, { models: [] }, { models: "x" }]) await add(400, bad);
  for (const missing of [{ models: [theirs] }, { client_id: "nobody" }]) await add(404, missing);
  await add(201, { models: [ada], starts: "10:15", client_id: "", kind: "fitting" });
  await me.booking({ title: "Coats", starts_on: today }, [bea], "confirmed");

  const page = async (path, call = me.call) => (await call("GET", me.page(path))).data.replaceAll("<!-- -->", "");
  const week = await page("appointments");
  assert.ok(week.includes("Another appointment at 10:15") && week.includes("Booked for Coats") && week.includes("Go-see with Acme"));
  assert.ok(!(await page(`appointments?model=${bea}`)).includes("10:15"));
  assert.ok((await page(`appointments?from=${addDays(today, 1)}`)).includes("Nothing in these seven days"));

  const { appointments } = await me.send(200, "GET", "appointments");
  const beas = appointments.find((item) => item.model === "Bea");
  const put = (status, part, who = me) => who.send(status, "PUT", `appointments/${beas.id}`, { ...visit, ...part });
  await put(400, { result: "maybe" });
  await put(200, { day: addDays(today, -1) });
  assert.match(await page("todo"), /Appointments to follow up/);
  const own = async (model) => (await expect(200, visitor(), "GET", (await me.send(201, "POST", `models/${model}/links`, { until: addDays(today, 30) })).path)).replaceAll("<!-- -->", "");
  const adas = await own(ada);
  assert.ok(adas.includes("Go-see with Acme") && adas.includes("Bring heels") && adas.includes("Ask for") && !adas.includes("Bea"));
  await put(200, { day: addDays(today, -1), result: "went", feedback: "Loved the walk" });
  assert.ok(!(await page("todo")).includes("Appointments to follow up"));
  assert.ok(!(await own(bea)).includes("Go-see"));
  const last = `appointments?from=${addDays(today, -1)}`;
  assert.ok((await page(last)).includes("Loved the walk") && !(await page(last, viewer)).includes("Loved the walk"));
  await other.send(404, "PUT", `appointments/${beas.id}`, { ...visit, client_id: "" });
  await other.send(404, "DELETE", `appointments/${beas.id}`);
  await me.send(200, "DELETE", `appointments/${beas.id}`);
  await me.send(404, "DELETE", `appointments/${beas.id}`);
});
