import assert from "node:assert/strict";
import { test } from "node:test";
import { brief } from "./castings-data.mjs";
import { agency } from "./bookings-helper.mjs";

test("a copied casting is a draft with the same brief and roles, and nobody in it", async () => {
  const me = await agency();
  const [client, ada] = [await me.client("Acme"), await me.model("Ada")];
  const { id } = await me.send(201, "POST", "castings", brief({ client_id: client }));
  await me.send(200, "PUT", `castings/${id}/status`, { status: "open" });
  const first = await me.send(200, "GET", `castings/${id}`);
  await me.send(201, "POST", `castings/${id}/people`, { role_id: first.roles[0].id, model_ids: [ada] });
  await me.send(201, "POST", `castings/${id}/notes`, { body: "Private" });
  const made = await me.send(200, "GET", `castings/${(await me.send(201, "POST", `castings/${id}/copy`, {})).id}`);
  const { casting, roles, people, notes, slots } = made;
  assert.deepEqual([casting.title, casting.status, casting.client_name, casting.brief, casting.location, casting.shoot_from, casting.deadline], ["Spring campaign", "draft", "Acme", "Two days outdoors", "Leeds", null, null]);
  assert.deepEqual(roles.map(({ name, wanted, needs }) => [name, wanted, needs]), [["Lead", 1, "Can swim"], ["Extra", 2, ""]]);
  assert.notEqual(roles[0].id, first.roles[0].id);
  assert.deepEqual([people, notes, slots], [[], [], []]);
  await me.send(403, "POST", `castings/${id}/copy`, {}, await me.person("viewer"));
  await (await agency()).send(404, "POST", `castings/${id}/copy`, {});
});
