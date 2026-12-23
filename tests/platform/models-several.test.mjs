import assert from "node:assert/strict";
import { test } from "node:test";
import { agency } from "./bookings-helper.mjs";

test("many models change at once, or none do", async () => {
  const [me, other] = [await agency(), await agency()];
  const [a, b, theirs] = [await me.model("Ada"), await me.model("Bea"), await other.model("Cleo")];
  const change = (status, action, models, tag, call) => me.send(status, "PUT", "models/several", { action, models, tag }, call);
  assert.equal((await change(200, "tag", [a, b, a], "New Faces")).changed, 2);
  assert.equal((await change(200, "tag", [a, b], "New Faces")).changed, 0);
  assert.equal((await change(200, "untag", [b], "New Faces")).changed, 1);
  await change(404, "paused", [a, theirs]);
  await change(400, "paused", []);
  await change(400, "tag", [a], "");
  await change(400, "tag", [a], "one, two");
  await change(400, "delete", [a]);
  await change(403, "paused", [a], "", await me.person("viewer"));
  const found = async (query) => (await me.send(200, "GET", `models?${query}`)).models.map((m) => [m.name, m.status, m.tags]);
  assert.deepEqual(await found("status=active"), [["Ada", "active", ["New Faces"]], ["Bea", "active", []]]);
  assert.equal((await change(200, "archived", [a, b])).changed, 2);
  assert.deepEqual(await found("status=current"), []);
  assert.equal((await me.call("GET", me.page("models?several=1&status=archived"))).status, 200);
});

test("a search is saved once for the team, and only if it opens", async () => {
  const me = await agency();
  const save = (status, name, query, call) => me.send(status, "POST", "models/searches", { name, query }, call);
  const { id } = await save(201, "Tall in Leeds", "page=3&status=current&heightMin=178&search=Leeds&junk=1");
  await save(409, "Tall in Leeds", "search=York");
  for (const query of ["status=current&page=2", "heightMin=tall", ""]) await save(400, "Nothing", query);
  const viewer = await me.person("viewer");
  await save(403, "Mine", "search=York", viewer);
  const page = await viewer("GET", me.page("models"));
  assert.ok(page.data.includes("Tall in Leeds") && page.data.includes("models?search=Leeds&amp;heightMin=178"));
  const other = await agency();
  await other.send(404, "DELETE", `models/searches/${id}`);
  await me.send(200, "DELETE", `models/searches/${id}`);
  await me.send(404, "DELETE", `models/searches/${id}`);
});
