import assert from "node:assert/strict";
import { test } from "node:test";
import { isProgram } from "../../lib/platform/site/rules.ts";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";
import { ok, publishedSite } from "./site-helper.mjs";
import { addPerson } from "./team-steps.mjs";

const person = { "user-agent": "Mozilla/5.0 (Windows NT 10.0) Firefox/140.0" };

test("programs are told apart from people", () => {
  assert.equal(isProgram(person["user-agent"]), false);
  for (const agent of [null, "", "Googlebot/2.1", "facebookexternalhit/1.1", "curl/8.0"]) assert.equal(isProgram(agent), true, String(agent));
});

test("opened pages are counted by day, without previews, programs or missing pages", async () => {
  const me = await publishedSite();
  const open = (path, headers = person, who = visitor()) => who("GET", me.url(path), undefined, headers);
  for (const path of ["", "", "/about"]) ok(await open(path));
  ok(await open("", { "user-agent": "Googlebot/2.1" }));
  ok(await open("?draft=1", person, me.call));
  assert.equal((await open("/nothing-here")).status, 404);
  const counted = () => sql("SELECT slug, views FROM site_visits WHERE org_id = (SELECT id FROM orgs WHERE handle = ?) ORDER BY slug", me.handle).map((r) => [r.slug, r.views]);
  assert.deepEqual(counted(), [["", 2], ["about", 1]]);
  const page = ok(await me.call("GET", me.page("site/visits?days=7")));
  assert.ok(page.includes("3 pages opened") && page.includes("About"));
  assert.ok(ok(await me.call("GET", me.page("site/visits?days=junk"))).includes("Last 30 days"));
  assert.notEqual((await (await addPerson(me, "booker")).call("GET", me.page("site/visits"))).status, 200);
});
