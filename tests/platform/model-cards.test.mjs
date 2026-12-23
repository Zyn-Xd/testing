import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { agency } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";
import { photo } from "./site-helper.mjs";

const today = todayIn("Europe/London");

test("a comp card link shows the card and nothing else, until it's cancelled", async () => {
  const [me, other] = [await agency(), await agency()];
  const [ada, bea] = [await me.model("Ada"), await me.model("Bea")];
  const add = async (model, book) => {
    const form = await photo();
    form.set("book", book);
    const answer = await me.call("POST", me.api(`models/${model}/photos`), form);
    assert.equal(answer.status, 201, JSON.stringify(answer.data));
    return answer.data.id;
  };
  const [cover, digital, hers] = [await add(ada, "portfolio"), await add(ada, "digitals"), await add(bea, "portfolio")];
  await me.send(200, "PUT", `models/${ada}`, { name: "Ada", email: "ada@private.test", phone: "020 7946 0001", bornOn: "1999-04-05", notes: "Allergic to wool", city: "Leeds" });
  await me.send(200, "PUT", `models/${ada}/measurements`, { takenOn: today, height: 178, hair: "Brown" });
  const link = (status, call = me.call, until = addDays(today, 9)) => me.send(status, "POST", `models/${ada}/card-links`, { until }, call);
  await link(403, await me.person("viewer"));
  await link(400, me.call, addDays(today, 900));
  await other.send(404, "POST", `models/${ada}/card-links`, { until: today });
  const { path } = await link(201);
  const guest = visitor();
  const page = await guest("GET", path);
  assert.equal(page.status, 200);
  for (const text of ["Ada", "178 cm", "noindex", cover]) assert.ok(page.data.includes(text), text);
  for (const text of ["ada@private.test", "7946", "1999", "wool", "Leeds", digital]) assert.ok(!page.data.includes(text), text);
  const status = async (id) => (await guest("GET", `/api${path}/photos/${id}`)).status;
  assert.deepEqual([await status(cover), await status(digital), await status(hers)], [200, 404, 404]);

  await me.send(200, "PUT", `models/${ada}`, { name: "Ada", bornOn: addDays(today, -365 * 16) });
  assert.ok(!(await guest("GET", path)).data.includes("178 cm"), "no measurements for someone under 18");
  assert.ok((await me.call("GET", me.page(`models/${ada}/card`))).data.includes("the link leaves out measurements"), "and the studio says so");

  const [{ id }] = sql("SELECT id FROM card_links WHERE model_id = ?", ada);
  await other.send(404, "DELETE", `models/${ada}/card-links/${id}`);
  await me.send(200, "DELETE", `models/${ada}/card-links/${id}`);
  assert.deepEqual([(await guest("GET", path)).status, await status(cover)], [404, 404]);
  const again = (await link(201)).path;
  await me.send(200, "PUT", `models/${ada}/status`, { status: "archived" });
  assert.equal((await guest("GET", again)).status, 404);
  await link(409);
});

test("the comp card uses the photos someone picked", async () => {
  const [me, other] = [await agency(), await agency()];
  const ada = await me.model("Ada");
  const add = async (book = "portfolio") => {
    const form = await photo();
    form.set("book", book);
    return (await me.call("POST", me.api(`models/${ada}/photos`), form)).data.id;
  };
  const ids = [];
  for (let i = 0; i < 7; i++) ids.push(await add());
  const digital = await add("digitals");
  const pick = (status, id, card, call = me.call) => me.send(status, "PUT", `models/${ada}/photos/${id}`, { card }, call);
  const { path } = await me.send(201, "POST", `models/${ada}/card-links`, { until: addDays(today, 9) });
  const guest = visitor();
  const shown = async () => {
    const [mine, theirs] = [(await me.call("GET", me.page(`models/${ada}/card`))).data, (await guest("GET", path)).data];
    const places = (html) => [...ids, digital].flatMap((id, i) => (html.includes(id) ? [i] : []));
    assert.deepEqual(places(mine), places(theirs), "the link shows the same card");
    return places(mine);
  };
  assert.deepEqual(await shown(), [0, 1, 2, 3, 4]);
  await pick(403, ids[6], true, await me.person("viewer"));
  await other.send(404, "PUT", `models/${ada}/photos/${ids[6]}`, { card: true });
  await pick(400, digital, true);
  for (const i of [6, 5]) await pick(200, ids[i], true);
  assert.deepEqual(await shown(), [0, 5, 6]);
  for (const i of [4, 3]) await pick(200, ids[i], true);
  await pick(409, ids[2], true);
  await pick(200, ids[6], false);
  await pick(200, ids[2], true);
  assert.deepEqual(await shown(), [0, 2, 3, 4, 5]);
  for (const i of [2, 3, 4, 5]) await pick(200, ids[i], false);
  assert.deepEqual(await shown(), [0, 1, 2, 3, 4], "the first ones again");
});
