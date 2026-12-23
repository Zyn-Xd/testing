import assert from "node:assert/strict";
import { test } from "node:test";
import { site, visitor } from "./helper.mjs";
import { both, ok, publish, publishedSite, savePage } from "./site-helper.mjs";

const go = async (path) => {
  const answer = await fetch(site + path, { redirect: "manual", headers: { "user-agent": "test" } });
  return [answer.status, answer.headers.get("location")?.replace(site, "") ?? null];
};

test("a page's old address leads to its new one, once that is published", async () => {
  const me = await publishedSite();
  me.pages.about = await savePage(me, me.pages.about, { slug: "who-we-are" });
  assert.deepEqual(await go(me.url("/about")), [200, null], "nothing changes for visitors yet");
  assert.equal((await go(me.url("/who-we-are")))[0], 404);
  ok(await publish(me));
  assert.deepEqual(await go(me.url("/about")), [308, me.url("/who-we-are")]);
  me.pages.about = await savePage(me, me.pages.about, { slug: "us" });
  ok(await publish(me));
  assert.deepEqual(await go(me.url("/about")), [308, me.url("/us")], "in one step, not two");
  assert.deepEqual(await go(me.url("/who-we-are")), [308, me.url("/us")]);

  const { id } = ok(await me.call("POST", me.api("site/pages"), { kind: "custom", name: both("About"), slug: "about" }), 201);
  const { page } = ok(await me.call("GET", me.api(`site/pages/${id}`)));
  await savePage(me, page, { sections: [{ ...page.sections[0], body: both("A new page.") }] });
  ok(await publish(me));
  assert.equal((await go(me.url("/about")))[0], 200, "a new page can take the address");
  ok(await me.call("DELETE", me.api(`site/pages/${me.pages.about.id}`)));
  ok(await publish(me));
  assert.equal((await go(me.url("/who-we-are")))[0], 404, "a deleted page isn't redirected to");
  assert.equal((await visitor()("GET", me.url("/never"))).status, 404);
});
