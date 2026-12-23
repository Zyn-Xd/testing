import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { agency } from "./bookings-helper.mjs";

const today = todayIn("Europe/London");

test("checks are noted by staff, and To do says when one runs out", async () => {
  const me = await agency();
  const model = await me.model("Checked Person");
  const path = (kind) => `models/${model}/checks/${kind}`;
  const check = { checked_on: today, until: addDays(today, 10), note: "Seen <in person>" };
  await me.send(200, "PUT", path("work"), check);
  for (const bad of [{ checked_on: addDays(today, 1) }, { until: addDays(today, -1) }, { checked_on: "" }, { note: "x".repeat(301) }]) await me.send(400, "PUT", path("work"), { ...check, ...bad });
  await me.send(400, "PUT", path("nothing"), check);
  await me.send(404, "PUT", "models/none/checks/work", check);
  await me.send(403, "PUT", path("work"), check, await me.person("viewer"));
  const other = await agency();
  await other.send(404, "PUT", path("work"), check);
  const todo = await me.call("GET", `/studio/${me.handle}/todo`);
  assert.ok(String(todo.data).includes("Model checks running out") && String(todo.data).includes("Checked Person"));
  await me.send(200, "DELETE", path("work"));
  await me.send(404, "DELETE", path("work"));
  assert.ok(!String((await me.call("GET", `/studio/${me.handle}/todo`)).data).includes("Model checks running out"));
});

test("under-18s wait on To do until a guardian's consent is noted", async () => {
  const me = await agency();
  const model = await me.model("Young Person");
  const born = (years) => me.send(200, "PUT", `models/${model}`, { name: "Young Person", bornOn: `${Number(today.slice(0, 4)) - years}-01-01` });
  const waits = async () => String((await me.call("GET", `/studio/${me.handle}/todo`)).data).includes("Under-18s without a guardian");
  await born(30);
  assert.equal(await waits(), false);
  await born(15);
  assert.equal(await waits(), true);
  await me.send(200, "PUT", `models/${model}/checks/guardian`, { checked_on: today, until: "", note: "" });
  assert.equal(await waits(), false);
});
