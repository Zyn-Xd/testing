import assert from "node:assert/strict";
import { test } from "node:test";
import { openCasting } from "./castings-data.mjs";
import { agency, expect } from "./bookings-helper.mjs";
import { visitor } from "./helper.mjs";

test("a client's yeses go on the shortlist, unless someone else said no", async () => {
  const me = await agency();
  const models = [await me.model("Ada"), await me.model("Bea"), await me.model("Cat"), await me.model("Dee")];
  const { id, get } = await openCasting(me, models);
  const move = async (name, stage) => me.send(200, "PUT", `castings/${id}/people/${(await get()).people.find((p) => p.name === name).id}`, { stage });
  for (const name of ["Ada", "Bea", "Dee"]) await move(name, "sent");
  await move("Dee", "callback");
  const body = { title: "Faces", intro: "", client_id: null, casting_id: id, models: models.map((model_id) => ({ model_id, note: "" })) };
  const pack = (await me.send(201, "POST", "castings/packages", body)).id;
  const link = async () => (await me.send(201, "POST", `castings/packages/${pack}/links`, { name: "Client", days: 7 })).path;
  const [first, second] = [await link(), await link()];
  const say = (path, model, answer) => expect(200, visitor(), "PUT", `/api${path}`, { model_id: model, answer, comment: "" });
  await Promise.all(models.map((model) => say(first, model, "yes")));
  await say(second, models[1], "no");
  assert.deepEqual(await me.send(200, "POST", `castings/packages/${pack}/shortlist`, {}), { moved: 1 });
  assert.deepEqual((await get()).people.map((p) => [p.name, p.stage]), [["Ada", "shortlisted"], ["Bea", "sent"], ["Cat", "suggested"], ["Dee", "callback"]]);
  await me.send(403, "POST", `castings/packages/${pack}/shortlist`, {}, await me.person("viewer"));
  await (await agency()).send(404, "POST", `castings/packages/${pack}/shortlist`, {});
  const loose = (await me.send(201, "POST", "castings/packages", { ...body, casting_id: null })).id;
  await me.send(409, "POST", `castings/packages/${loose}/shortlist`, {});
});
