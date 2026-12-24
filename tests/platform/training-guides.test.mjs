import assert from "node:assert/strict";
import { test } from "node:test";
import { agency, expect } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { account } from "./me-helper.mjs";

const page = (me, path, call = me.call, status = 200) => expect(status, call, "GET", me.page(`training${path}`));
const question = { ask: "Which one?", why: "Because-of-this", several: false, answers: [{ body: "Left", right: true, why: "Left-why" }, { body: "Right" }] };
async function guide(me, title = "My guide") {
  const { id } = await me.send(201, "POST", "training/guides", { title });
  const { id: lesson } = await me.send(201, "POST", `training/guides/${id}/lessons`, { title: "Lesson one" });
  return { id, lesson };
}

test("a guide is written, put in order, published, copied and put away", async () => {
  const me = await agency();
  const { id, lesson } = await guide(me);
  const publish = (status) => me.send(status, "PUT", `training/guides/${id}/state`, { state: "published" });
  await publish(409);
  const add = async (body) => (await me.send(201, "POST", `training/lessons/${lesson}/blocks`, body)).id;
  const blocks = [await add({ kind: "heading", body: "Hello" }), await add({ kind: "words", body: "<b>Not bold</b>" }), await add({ kind: "checklist", body: "- Shoes\n- Shoes\nWater" }), await add({ kind: "link", body: "More", url: "example.com/a" })];
  await me.send(400, "POST", `training/lessons/${lesson}/blocks`, { kind: "link", body: "Bad", url: "javascript:alert(1)" });
  await me.send(400, "POST", `training/lessons/${lesson}/blocks`, { kind: "picture", body: "No file" });
  await me.send(200, "PUT", `training/lessons/${lesson}/blocks`, { ids: [...blocks].reverse() });
  await me.send(409, "PUT", `training/lessons/${lesson}/blocks`, { ids: blocks.slice(1) });
  assert.deepEqual(sql("SELECT id FROM training_blocks WHERE lesson_id = ? ORDER BY position", lesson).map((row) => row.id), [...blocks].reverse());
  const { id: asked } = await me.send(201, "POST", `training/lessons/${lesson}/questions`, question);
  await me.send(400, "POST", `training/lessons/${lesson}/questions`, { ...question, answers: [{ body: "A", right: true }, { body: "B", right: true }] });
  const preview = await page(me, `/${id}/preview`);
  // The page's own data also holds the words, inside a script where they're only a string.
  const shown = preview.replace(/<script[\s\S]*?<\/script>/g, "");
  assert.ok(shown.includes("&lt;b&gt;Not bold") && !shown.includes("<b>Not bold"), "text stays text");
  assert.ok(preview.includes('rel="noopener noreferrer"') && !preview.includes("Because-of-this") && !preview.includes("Left-why"));
  const [left] = sql("SELECT id FROM training_answers WHERE question_id = ? AND is_right = 1", asked);
  assert.equal((await me.send(200, "POST", `training/lessons/${lesson}/try`, { ticked: [left.id] })).right, 1);
  await publish(200);
  await me.send(409, "DELETE", `training/guides/${id}`);
  await me.send(409, "DELETE", `training/lessons/${lesson}`);
  const { id: copy } = await me.send(201, "POST", `training/guides/${id}/copy`);
  assert.ok((await page(me, `/${copy}`)).includes("My guide (copy)"));
  assert.equal(sql("SELECT a.id FROM training_answers a JOIN training_questions q ON q.id = a.question_id JOIN training_lessons l ON l.id = q.lesson_id WHERE l.guide_id = ?", copy).length, 2);
  await me.send(200, "DELETE", `training/guides/${copy}`);
  await me.send(200, "PUT", `training/guides/${id}/state`, { state: "archived" });
  assert.ok((await page(me, "?state=archived")).includes("My guide"));
});

test("a picture is checked, and only seen by those who may", async () => {
  const [me, other] = [await agency(), await agency()];
  const { id, lesson } = await guide(me);
  const send = (bytes) => {
    const form = new FormData();
    form.set("body", "A plain wall");
    form.set("picture", new Blob([Uint8Array.from(bytes)]), "a.jpg");
    return me.call("POST", me.api(`training/lessons/${lesson}/blocks`), form);
  };
  assert.equal((await send([1, 2, 3, 4])).status, 400);
  assert.equal((await send(new Array(1_200_001).fill(0xff))).status, 413);
  const made = await send([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  assert.equal(made.status, 201, JSON.stringify(made.data));
  const at = `training/blocks/${made.data.id}`;
  await me.send(200, "GET", at);
  await expect(404, other.call, "GET", other.api(at));
  const { id: copy } = await me.send(201, "POST", `training/guides/${id}/copy`);
  assert.equal(sql("SELECT f.block_id FROM training_picture_files f JOIN training_blocks b ON b.id = f.block_id JOIN training_lessons l ON l.id = b.lesson_id WHERE l.guide_id = ?", copy).length, 1);
  const [ada, bea] = [await me.model("Ada"), await me.model("Bea")];
  const [mine, hers] = [await account(me, ada), await account(me, bea, { name: "Bea Test" })];
  await me.send(200, "PUT", `training/guides/${id}/state`, { state: "published" });
  await me.send(201, "POST", `training/guides/${id}/given`, { models: [ada] });
  const picture = await mine.call("GET", `/api/studio/me/${ada}/${at}`);
  assert.deepEqual([picture.status, picture.headers.get("content-type")], [200, "image/jpeg"]);
  await hers.send(404, "GET", at);
});

test("starters are drafts, and other people can't touch a guide", async () => {
  const [me, other] = [await agency(), await agency()];
  const { id } = await me.send(201, "POST", "training/guides", { starter: "safety" });
  await me.send(400, "POST", "training/guides", { starter: "nothing" });
  assert.equal(sql("SELECT state FROM training_guides WHERE id = ?", id)[0].state, "draft");
  assert.ok((await page(me, `/${id}/preview`)).includes("Staying safe, and saying no"));
  const [{ id: lesson }] = sql("SELECT id FROM training_lessons WHERE guide_id = ? ORDER BY position", id);
  const [{ id: block }] = sql("SELECT id FROM training_blocks WHERE lesson_id = ?", lesson);
  const viewer = await me.person("viewer");
  const tries = [["PUT", `guides/${id}`, { title: "x" }], ["DELETE", `guides/${id}`], ["PUT", `guides/${id}/state`, { state: "archived" }], ["POST", `guides/${id}/copy`], ["POST", `guides/${id}/lessons`, { title: "x" }], ["PUT", `lessons/${lesson}`, { title: "x" }], ["DELETE", `lessons/${lesson}`], ["PUT", `blocks/${block}`, { body: "x" }], ["DELETE", `blocks/${block}`], ["POST", `lessons/${lesson}/questions`, question]];
  for (const [verb, path, body] of tries) {
    await other.send(404, verb, `training/${path}`, body);
    await me.send(403, verb, `training/${path}`, body, viewer);
  }
  await page(other, `/${id}`, other.call, 404);
  await page(me, `/${id}`, viewer);
  await page(me, `/${id}/people`, viewer, 404);
  await page(me, "/new", viewer, 404);
});
