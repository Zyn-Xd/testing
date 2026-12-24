import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";
import { account } from "./me-helper.mjs";

const today = todayIn("Europe/London");
/** A published guide: one lesson to read with a checklist, and one with a question. */
async function published(me, title = "Casting day") {
  const { id } = await me.send(201, "POST", "training/guides", { title });
  const lessons = [];
  for (const name of ["Read me", "Answer me"]) {
    const { id: lesson } = await me.send(201, "POST", `training/guides/${id}/lessons`, { title: name });
    await me.send(201, "POST", `training/lessons/${lesson}/blocks`, { kind: "checklist", body: "Water\nShoes" });
    lessons.push(lesson);
  }
  await me.send(201, "POST", `training/lessons/${lessons[1]}/questions`, { ask: "Pick two", why: "Secret-why", several: true, answers: [{ body: "A", right: true }, { body: "B", right: true }, { body: "C" }] });
  await me.send(200, "PUT", `training/guides/${id}/state`, { state: "published" });
  return { id, lessons };
}
const version = (lesson) => sql("SELECT changed_at FROM training_lessons WHERE id = ?", lesson)[0].changed_at;
const people = (me, id) => expect(200, me.call, "GET", me.page(`training/${id}/people`));

test("a model reads a guide, answers its questions, and the agency sees how far they are", async () => {
  const me = await agency();
  const ada = await me.model("Ada");
  const mine = await account(me, ada);
  const { id, lessons: [first, second] } = await published(me);
  await mine.send(404, "POST", `training/lessons/${first}/read`, { changed_at: version(first) });
  await me.send(400, "POST", `training/guides/${id}/given`, { models: [ada], finish_by: addDays(today, -1) });
  assert.deepEqual(await me.send(201, "POST", `training/guides/${id}/given`, { models: [ada], finish_by: addDays(today, 5) }), { given: 1, had: 0 });
  assert.deepEqual(await me.send(201, "POST", `training/guides/${id}/given`, { group: "all" }), { given: 0, had: 1 });
  assert.ok((await mine.page()).includes("A guide for you: Casting day"));
  assert.ok((await mine.page("training")).includes("What to do next"));
  const [{ id: block }] = sql("SELECT id FROM training_blocks WHERE lesson_id = ?", first);
  await mine.send(200, "PUT", `training/blocks/${block}`, { item: "Water", on: true });
  await mine.send(409, "PUT", `training/blocks/${block}`, { item: "Money", on: true });
  assert.match(await mine.page(`training/lessons/${first}`), /checked=""/);
  await mine.send(409, "POST", `training/lessons/${first}/read`, { changed_at: 1 });
  await mine.send(200, "POST", `training/lessons/${first}/read`, { changed_at: version(first) });
  await mine.send(409, "POST", `training/lessons/${second}/read`, { changed_at: version(second) });
  const lesson = await mine.page(`training/lessons/${second}`);
  assert.ok(lesson.includes("Pick two") && !lesson.includes("Secret-why") && !lesson.includes("is_right"));
  const [a, b, c] = sql("SELECT a.id FROM training_answers a JOIN training_questions q ON q.id = a.question_id WHERE q.lesson_id = ? ORDER BY a.position", second).map((row) => row.id);
  const answer = (status, ticked) => mine.send(status, "POST", `training/lessons/${second}/answers`, { ticked, changed_at: version(second) });
  await answer(400, []);
  const right = await answer(200, [a, b]);
  assert.deepEqual([right.right, right.of, right.finished, right.marked[0].why], [1, 1, true, "Secret-why"]);
  assert.equal((await answer(200, [c])).right, 0);
  assert.deepEqual({ ...sql("SELECT best, best_of, tries FROM training_done WHERE lesson_id = ?", second)[0] }, { best: 1, best_of: 1, tries: 2 }, "the best is kept");
  assert.ok((await people(me, id)).includes("Finished"));
  assert.ok((await expect(200, me.call, "GET", me.page("team/notices"))).includes("Ada finished the guide: Casting day"));
  assert.ok((await expect(200, me.call, "GET", me.page(`training/models/${ada}`))).includes("Ada Test"));
  assert.match(await me.send(200, "GET", `training/export?guide=${id}`), /Ada,Casting day,.*Finished,2,2,1,1/);
  // An edit afterwards says so and takes nothing away.
  await me.send(200, "PUT", `training/blocks/${block}`, { body: "Water\nCoat" });
  assert.ok((await people(me, id)).includes("Changed since"));
  assert.ok((await mine.page(`training/guides/${id}`)).includes("Changed since you read it"));
  assert.notEqual(sql("SELECT finished_at FROM training_given WHERE guide_id = ?", id)[0].finished_at, null);
  await mine.send(200, "POST", `training/lessons/${first}/read`, { changed_at: version(first) });
  assert.ok(!(await people(me, id)).includes("Changed since"));
  // Back in draft it's hidden, and everything is there again afterwards.
  await me.send(200, "PUT", `training/guides/${id}/state`, { state: "draft" });
  await expect(404, mine.call, "GET", `${mine.base}/training/guides/${id}`);
  assert.ok(!(await mine.page()).includes("A guide for you"));
  await me.send(409, "DELETE", `training/guides/${id}`);
});

test("guides go to a tag, and by themselves to every new model", async () => {
  const me = await agency();
  const [ada, bea, old] = [await me.model("Ada"), await me.model("Bea"), await me.model("Old")];
  await me.send(200, "PUT", "models/several", { action: "tag", tag: "New faces", models: [ada, old] });
  await me.send(200, "PUT", `models/${old}/status`, { status: "archived" });
  const { id } = await published(me);
  assert.equal((await me.send(201, "POST", `training/guides/${id}/given`, { group: "tag:New faces" })).given, 1);
  await me.send(409, "POST", `training/guides/${id}/given`, { group: "tag:Nobody" });
  await me.send(400, "POST", `training/guides/${id}/given`, { group: "city:Leeds" });
  await me.send(404, "POST", `training/guides/${id}/given`, { models: [old] });
  await me.send(200, "PUT", `training/guides/${id}`, { title: "Casting day", every_new: "on", every_days: "14" });
  const cyn = await me.model("Cyn");
  const has = sql("SELECT model_id, finish_by FROM training_given WHERE guide_id = ?", id);
  assert.deepEqual(new Set(has.map((row) => row.model_id)), new Set([ada, cyn]));
  assert.ok(has.find((row) => row.model_id === cyn).finish_by > addDays(today, 12));
  assert.ok(!has.some((row) => row.model_id === bea));
});

test("a guide past its day is a gentle line in To do, with one reminder a day", async () => {
  const [me, other] = [await agency(), await agency()];
  const [ada, bea] = [await me.model("Ada"), await me.model("Bea")];
  const mine = await account(me, ada, { who: "guardian", name: "Pat Parent" });
  const { id } = await published(me);
  await me.send(201, "POST", `training/guides/${id}/given`, { models: [ada, bea], finish_by: today });
  assert.ok(!(await expect(200, me.call, "GET", me.page("todo"))).includes("Guides past their day"));
  sql("UPDATE training_given SET finish_by = ? WHERE guide_id = ?", addDays(today, -1), id);
  assert.ok((await expect(200, me.call, "GET", me.page("todo"))).includes("Guides past their day"));
  assert.ok((await mine.page(`training/guides/${id}`)).includes("Read it when you can"));
  const given = (model) => sql("SELECT id FROM training_given WHERE guide_id = ? AND model_id = ?", id, model)[0].id;
  await me.send(200, "POST", `training/given/${given(ada)}/remind`);
  await me.send(409, "POST", `training/given/${given(ada)}/remind`);
  await me.send(409, "POST", `training/given/${given(bea)}/remind`);
  assert.ok((await mine.page()).includes("When you have a moment: Casting day"));
  await me.send(200, "PUT", `training/given/${given(ada)}`, { finish_by: addDays(today, 9) });
  for (const [verb, at, body] of [["PUT", "", { finish_by: "" }], ["DELETE", ""], ["POST", "/remind"]]) await other.send(404, verb, `training/given/${given(ada)}${at}`, body);
  await me.send(200, "DELETE", `training/given/${given(ada)}`);
  await expect(404, mine.call, "GET", `${mine.base}/training/guides/${id}`);
  await expect(401, visitor(), "GET", `/api/studio/me/${ada}/training/blocks/x`);
});
