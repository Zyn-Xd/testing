import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { account } from "./me-helper.mjs";

const today = todayIn("Europe/London");

test("the model sees goals and what is shared, and nothing private", async () => {
  const me = await agency();
  const ada = await me.model("Ada");
  const [mine, parent] = [await account(me, ada), await account(me, ada, { who: "guardian", name: "Pat Parent" })];
  const at = `training/models/${ada}`;
  const { id: goal } = await me.send(201, "POST", `${at}/goals`, { title: "Walk in heels", by_on: addDays(today, 30) });
  const { id: secret } = await me.send(201, "POST", `${at}/notes`, { body: "Private-words" });
  await me.send(201, "POST", `${at}/notes`, { body: "Shared-words", shared: "on" });
  await me.send(201, "POST", `${at}/levels`, { area: "language", name: "French", level: "2", set_on: addDays(today, -40) });
  await me.send(201, "POST", `${at}/levels`, { area: "language", name: "french", level: "4" });
  await me.send(400, "POST", `${at}/levels`, { area: "skill", level: "4" });
  await me.send(400, "POST", `${at}/levels`, { area: "runway", level: "6" });
  await me.send(400, "POST", `${at}/levels`, { area: "runway", level: "3", set_on: addDays(today, 2) });
  for (const one of [mine, parent]) {
    const plan = await one.page("training/plan");
    assert.ok(plan.includes("Walk in heels") && plan.includes("Shared-words") && !plan.includes("Private-words") && !/french/i.test(plan));
  }
  await me.send(200, "PUT", at, { show_levels: true });
  assert.match(await mine.page("training/plan"), /french[\s\S]*Strong \(4 of 5\)[\s\S]*learning on/);
  await me.send(200, "PUT", `training/notes/${secret}`, { shared: true });
  assert.ok((await mine.page("training/plan")).includes("Private-words"));
  await me.send(200, "PUT", `training/notes/${secret}`, { shared: false });
  assert.ok(!(await mine.page("training/plan")).includes("Private-words"));
  await me.send(200, "PUT", `training/goals/${goal}`, { done: true });
  assert.ok((await mine.page()).includes("Goal reached: Walk in heels"));
  // Their own notes are theirs: the agency reads them, and only the writer deletes them.
  const { id: own } = await mine.send(201, "POST", "training/notes", { body: "I felt nervous" });
  assert.ok((await expect(200, me.call, "GET", me.page(at))).includes("I felt nervous"));
  await me.send(403, "DELETE", `training/notes/${own}`);
  await parent.send(404, "DELETE", `training/notes/${own}`);
  await mine.send(404, "DELETE", `training/notes/${secret}`);
  await mine.send(200, "DELETE", `training/notes/${own}`);
});

test("feedback is about work they did, and stays private until it's shared", async () => {
  const [me, other] = [await agency(), await agency()];
  const [ada, bea] = [await me.model("Ada"), await me.model("Bea")];
  const mine = await account(me, ada);
  const job = await me.booking({ title: "Coat shoot", starts_on: addDays(today, -2) }, [ada], "confirmed");
  const at = `training/models/${ada}/feedback`;
  await me.send(404, "POST", `training/models/${bea}/feedback`, { work: `job:${job}`, went_well: "x" });
  await me.send(400, "POST", at, { work: `job:${job}` });
  const { id } = await me.send(201, "POST", at, { work: `job:${job}`, went_well: "On-time-and-kind" });
  assert.ok(!(await mine.page("training/plan")).includes("On-time-and-kind"));
  assert.ok(!(await mine.page()).includes("Feedback for you"));
  await me.send(200, "PUT", `training/feedback/${id}`, { shared: true });
  assert.ok((await mine.page("training/plan")).includes("On-time-and-kind") && (await mine.page()).includes("Feedback for you: Coat shoot"));
  await me.send(200, "PUT", `training/feedback/${id}`, { shared: false });
  assert.ok(!(await mine.page()).includes("Feedback for you"), "the news goes too");
  const viewer = await me.person("viewer");
  for (const [verb, path, body] of [["PUT", `feedback/${id}`, { shared: true }], ["DELETE", `feedback/${id}`], ["POST", `models/${ada}/goals`, { title: "x" }], ["POST", `models/${ada}/notes`, { body: "x" }], ["PUT", `models/${ada}`, { show_levels: true }]]) {
    await other.send(404, verb, `training/${path}`, body);
    await me.send(403, verb, `training/${path}`, body, viewer);
  }
  await expect(404, viewer, "GET", me.page(`training/models/${ada}`));
  await expect(404, other.call, "GET", other.page(`training/models/${ada}`));
});

test("an archived model gets nothing new, and erasing takes the plan with it", async () => {
  const me = await agency();
  const ada = await me.model("Ada");
  const mine = await account(me, ada);
  await me.send(201, "POST", `training/models/${ada}/goals`, { title: "Goal" });
  await mine.send(201, "POST", "training/notes", { body: "Mine" });
  assert.ok((await expect(200, me.call, "GET", me.page("team/notices"))).includes("Ada added a note to their plan."));
  const kept = await expect(200, mine.call, "GET", "/api/studio/account/data");
  assert.ok(JSON.stringify(kept).includes('"Mine"'));
  await me.send(200, "PUT", `models/${ada}/status`, { status: "archived" });
  await me.send(409, "POST", `training/models/${ada}/goals`, { title: "Another" });
  await me.send(200, "POST", "erase", { kind: "models", id: ada, password: "a long test password" });
  for (const table of ["training_goals", "training_notes", "training_given"]) assert.deepEqual(sql(`SELECT * FROM ${table} WHERE model_id = ?`, ada), [], table);
  assert.ok(!(await expect(200, me.call, "GET", me.page("team/notices"))).includes("added a note to their plan"));
});
