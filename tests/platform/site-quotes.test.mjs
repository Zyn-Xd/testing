import assert from "node:assert/strict";
import { test } from "node:test";
import { visitor } from "./helper.mjs";
import { both, ok, publish, publishedSite, savePage } from "./site-helper.mjs";

test("quotes are checked, need a name and show their words safely", async () => {
  const me = await publishedSite();
  const section = (quotes, tone = "tinted") => ({ id: crypto.randomUUID(), type: "quotes", tone, heading: both("What clients say"), quotes });
  const quote = { words: both("They are <b>always</b> on time."), who: "Cat Buyer", role: both("Acme") };
  const send = (sections) => me.call("PUT", me.api(`site/pages/${me.pages.about.id}`), { ...me.pages.about, sections });
  assert.equal((await send([section([quote], "loud")])).status, 400);
  assert.equal((await send([section(Array(9).fill(quote))])).status, 400);
  me.pages.about = await savePage(me, me.pages.about, { sections: [section([{ ...quote, who: "" }])] });
  const refused = await publish(me);
  assert.equal(refused.status, 400);
  assert.match(refused.data.error, /What people say\) needs words and a name/);
  me.pages.about = await savePage(me, me.pages.about, { sections: [section([quote])] });
  ok(await publish(me));
  const page = ok(await visitor()("GET", me.url("/about")));
  assert.match(page, /<blockquote[\s\S]*They are &lt;b&gt;always&lt;\/b&gt; on time\.[\s\S]*Cat Buyer[\s\S]*Acme/);
});
