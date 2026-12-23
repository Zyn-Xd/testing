import assert from "node:assert/strict";
import { test } from "node:test";
import { workspace } from "./helper.mjs";
import { ok } from "./site-helper.mjs";
import { addPerson } from "./team-steps.mjs";

const find = async (who, me, q) => ok(await who.call("GET", me.api(`search?${new URLSearchParams({ q })}`))).groups;
const names = (groups) => Object.fromEntries(groups.map((g) => [g.name, g.items.map((item) => item.name)]));

test("one search looks through everything, best matches first", async () => {
  const me = await workspace();
  const add = async (path, body) => ok(await me.call("POST", me.api(path), body), 201);
  await add("models", { name: "Ada Winter", email: "ada.secret@example.com" });
  const { id } = await add("models", { name: "Winter Jones" });
  await add("clients", { name: "Winter Coats Ltd", type: "brand" });
  await add("bookings", { title: "The winter shoot", location: "Leeds 100%" });
  const found = await find(me, me, " WINTER ");
  assert.deepEqual(names(found), { Models: ["Winter Jones", "Ada Winter"], Bookings: ["The winter shoot"], Clients: ["Winter Coats Ltd"] });
  assert.equal(found[0].items[0].path, `models/${id}`);
  for (const group of found) for (const item of group.items) assert.equal((await me.call("GET", me.page(item.path))).status, 200, item.path);
  assert.deepEqual(names(await find(me, me, "100%")), { Bookings: ["The winter shoot"] }, "signs are ordinary letters");
  for (const none of ["", "w", "zzzz", "%%"]) assert.deepEqual(await find(me, me, none), [], none);
  assert.equal((await me.call("GET", me.api(`search?q=${"a".repeat(81)}`))).status, 400);
});

test("it only finds what a person may see", async () => {
  const [me, other] = [await workspace(), await workspace()];
  ok(await me.call("POST", me.api("models"), { name: "Ada", email: "ada.secret@example.com" }), 201);
  const viewer = await addPerson(me, "viewer");
  assert.equal((await find(me, me, "ada.secret")).length, 1);
  assert.deepEqual(await find(viewer, me, "ada.secret"), [], "an email can't be guessed");
  assert.equal((await find(viewer, me, "ada")).length, 1);
  assert.deepEqual(await find(other, other, "ada"), []);
  assert.equal((await other.call("GET", me.api("search?q=ada"))).status, 404);
});
