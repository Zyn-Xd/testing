import assert from "node:assert/strict";
import { test } from "node:test";
import { backedUp, notBackedUp } from "../../lib/platform/team/tables.ts";
import { agency } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";

test("every table of a workspace is either in the backup or left out on purpose", () => {
  const tables = sql("SELECT m.name FROM sqlite_master m WHERE m.type = 'table' AND EXISTS (SELECT 1 FROM pragma_table_info(m.name) c WHERE c.name = 'org_id')").map((t) => t.name);
  assert.deepEqual(tables.filter((name) => !backedUp.includes(name) && !notBackedUp.includes(name)), []);
});

test("an owner can take a copy of their own workspace and nothing else", async () => {
  const [me, other] = [await agency(), await agency()];
  await other.model("Stranger");
  const [ada, client] = [await me.model("Ada “the” Great"), await me.client("Acme")];
  const id = await me.booking({ title: "Coat shoot", client_id: client, starts_on: "2027-01-02" }, [ada], "confirmed");
  const { path } = await me.send(201, "POST", `bookings/${id}/share`, { until: "2027-03-01" });
  const answer = await me.call("GET", me.api("team/backup"));
  assert.equal(answer.status, 200);
  const file = answer.data;
  assert.equal(file.workspace.handle, me.handle);
  assert.deepEqual([file.models.length, file.models[0].name, file.jobs[0].title, file.job_models.length, file.people[0].role], [1, "Ada “the” Great", "Coat shoot", 1, "owner"]);
  assert.deepEqual(Object.keys(file).filter((key) => backedUp.includes(key)).length, backedUp.length);
  const text = JSON.stringify(file);
  assert.ok(!text.includes("Stranger") && !text.includes(path.slice(-64)) && !text.includes('"password"') && !text.includes('"token_hash"'));
  await me.send(403, "GET", "team/backup", undefined, await me.person("manager"));
  await me.send(403, "GET", "team/backup", undefined, await me.person("booker"));
});

test("a big workspace comes out whole", async () => {
  const me = await agency();
  sql("INSERT INTO client_tags (client_id, org_id, tag) WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 2300) SELECT ?, o.id, 'tag ' || i FROM n, orgs o WHERE o.handle = ?", await me.client("Acme"), me.handle);
  assert.equal(new Set((await me.send(200, "GET", "team/backup")).client_tags.map((t) => t.tag)).size, 2300);
});
