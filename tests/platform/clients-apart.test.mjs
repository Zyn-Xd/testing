import assert from "node:assert/strict";
import { test } from "node:test";
import { findGroups, pairKey } from "../../lib/platform/clients/match.ts";
import { agency } from "./bookings-helper.mjs";

test("clients marked as different are only grouped through somebody else", () => {
  const make = (...ids) => ids.map((id) => ({ id, name: "Vogue", email: "", website: "" }));
  const groups = (clients, ...pairs) => findGroups(clients, new Set(pairs.map(([a, b]) => pairKey(b, a)))).map((group) => group.clients.map((client) => client.id).join(""));
  assert.deepEqual(groups(make("a", "b")), ["ab"]);
  assert.deepEqual(groups(make("a", "b"), ["a", "b"]), []);
  assert.deepEqual(groups(make("a", "b", "c"), ["a", "b"]), ["abc"], "c matches both");
  assert.deepEqual(groups(make("a", "b", "c"), ["a", "b"], ["a", "c"]), ["bc"]);
  assert.deepEqual(groups(make("a", "x", "c", "d"), ["a", "c"], ["a", "d"]), ["axcd"], "an unmarked one in the middle still joins them");
  const many = Array.from({ length: 5000 }, (_, i) => ({ id: `c${i}`, name: "Same", email: "", website: "" }));
  const start = performance.now();
  assert.equal(findGroups(many, new Set([pairKey("c1", "c2")])).length, 1);
  assert.ok(performance.now() - start < 1000);
});

test("a pair can be hidden from the duplicates and shown again", async () => {
  const [me, other] = [await agency(), await agency()];
  const [one, two, stranger] = [await me.client("Vogue"), await me.client("Vogue Ltd"), await other.client("Vogue")];
  const page = async () => (await me.call("GET", me.page("clients/duplicates"))).data;
  assert.ok((await page()).includes("Same name"));
  await me.send(400, "POST", `clients/${one}/apart`, { from: [one] });
  await me.send(400, "POST", `clients/${one}/apart`, { from: [] });
  await me.send(404, "POST", `clients/${one}/apart`, { from: [stranger] });
  await me.send(403, "POST", `clients/${one}/apart`, { from: [two] }, await me.person("viewer"));
  await me.send(200, "POST", `clients/${two}/apart`, { from: [one] });
  await me.send(200, "POST", `clients/${one}/apart`, { from: [two] });
  assert.ok((await page()).includes("1 pair is hidden") && !(await page()).includes("Same name"));
  await me.send(200, "DELETE", "clients/apart");
  assert.ok((await page()).includes("Same name"));
  await me.send(200, "POST", `clients/${one}/apart`, { from: [two] });
  await me.send(200, "POST", `clients/${one}/merge`, { from: two });
  assert.ok(!(await page()).includes("hidden because"), "merging them after all clears it");
});
