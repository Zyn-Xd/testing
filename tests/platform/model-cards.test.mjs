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
