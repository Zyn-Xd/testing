import assert from "node:assert/strict";
import { test } from "node:test";
import { agency } from "./bookings-helper.mjs";

test("the history downloads with the page's filters, for managers only", async () => {
  const [me, other] = [await agency(), await agency()];
  await me.model("Ada");
  await me.model('=HYPERLINK("x")');
  await other.model("Stranger");
  const read = async (query) => (await me.send(200, "GET", `team/history/export?${query}`)).trim().split("\r\n");
  const all = await read("");
  assert.equal(all[0].replace("\ufeff", ""), "When,Who,What,About");
  assert.match(all.find((line) => line.endsWith("Ada")), /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d,Test Person,added the model,Ada$/);
  assert.ok(!all.join().includes("Stranger"));
  assert.ok(!all.some((line) => /,"?=HYPERLINK/.test(line)), "a name can't become a formula");
  assert.deepEqual((await read("words=ada")).length, 2);
  assert.equal((await read("to=2020-01-01")).length, 1);
  await me.send(403, "GET", "team/history/export", undefined, await me.person("booker"));
  await other.send(200, "GET", "team/history/export");
  assert.equal((await other.call("GET", me.api("team/history/export"))).status, 404);
  assert.ok((await me.call("GET", me.page("team/history?words=ada"))).data.includes("team/history/export?words=ada"));
});
