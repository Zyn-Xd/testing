import assert from "node:assert/strict";
import { test } from "node:test";
import { visitor } from "./helper.mjs";
import { both, ok, photo, publish, publishedSite, revision, savePage, startedSite } from "./site-helper.mjs";

const versionIds = async (me) => [...new Set([...ok(await me.call("GET", me.page("site/versions"))).matchAll(/\\?"id\\?":\\?"([0-9a-f-]{36})\\?",\\?"number\\?":(\d+)/g)].map((m) => `${m[2]} ${m[1]}`))].sort().map((line) => line.split(" ")[1]);

test("a published site: pages, words for search engines and the sitemap", async () => {
  const me = await publishedSite();
  const guest = visitor();
  const about = ok(await guest("GET", me.url("/about")));
  assert.match(about, /First part\./);
  assert.match(about, /<h1[^>]*>About<\/h1>/);
  assert.equal(about.match(/<h1/g).length, 1);
  assert.match(about, new RegExp(`<title>About, ${me.workspace}</title>`));
  assert.match(about, new RegExp(`rel="canonical" href="http://localhost:\\d+/m/${me.handle}/about"`));
  assert.doesNotMatch(about, /noindex/);
  const data = JSON.parse(about.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
  assert.equal(data["@graph"][0]["@type"], "Organization");
  assert.match(ok(await guest("GET", me.url("/models"))), /Ada Test/);
  const map = await guest("GET", me.url("/sitemap.xml"));
  assert.match(map.headers.get("content-type"), /xml/);
  assert.equal(ok(map).match(/<loc>/g).length, 4);
  for (const path of ["/nothing", "/fr", "/about/more"]) assert.equal((await guest("GET", me.url(path))).status, 404, path);
});

test("changes stay private until published, and earlier versions come back", async () => {
  const me = await publishedSite();
  const guest = visitor();
  const [words] = me.pages.about.sections;
  await savePage(me, me.pages.about, { sections: [{ ...words, body: both("Changed words.") }] });
  assert.match(ok(await guest("GET", me.url("/about"))), /First part/);
  const draft = ok(await me.call("GET", me.url("/about?draft=1")));
  assert.match(draft, /Changed words/);
  assert.match(draft, /noindex/);
  const refused = (await guest("GET", me.url("/about?draft=1"))).data;
  assert.ok(refused.includes("/enter") && !refused.includes("Changed words"), "a visitor is sent to sign in and gets none of the draft");

  const at = await revision(me);
  const both2 = await Promise.all([1, 2].map(() => me.call("POST", me.api("site/publish"), { revision: at })));
  assert.deepEqual(both2.map((r) => r.status).sort(), [200, 409], "only one of two publishes wins");
  assert.equal((await publish(me)).status, 409, "nothing new to publish");
  assert.match(ok(await guest("GET", me.url("/about"))), /Changed words/);

  const [first, second] = await versionIds(me);
  assert.ok(first && second);
  assert.match(ok(await me.call("GET", me.url("/about?version=1"))), /First part/);
  ok(await me.call("POST", me.api(`site/versions/${first}`), { to: "live" }));
  assert.match(ok(await guest("GET", me.url("/about"))), /First part/);
  assert.match(ok(await me.call("GET", me.url("/about?draft=1"))), /Changed words/, "the draft is kept");
  ok(await me.call("POST", me.api(`site/versions/${first}`), { to: "draft" }));
  assert.match(ok(await me.call("GET", me.url("/about?draft=1"))), /First part/);
  ok(await publish(me));

  const other = await publishedSite();
  assert.equal((await other.call("POST", other.api(`site/versions/${first}`), { to: "live" })).status, 404);

  ok(await me.call("DELETE", me.api("site/publish")));
  assert.equal((await guest("GET", me.url("/about"))).status, 404);
  ok(await publish(me));
  assert.equal((await guest("GET", me.url())).status, 200);
});

test("taking a model off hides them straight away", async () => {
  const me = await publishedSite();
  const guest = visitor();
  assert.match(ok(await guest("GET", me.url("/models"))), /Ada Test/);
  ok(await me.call("DELETE", me.api(`site/models/${me.model}`)));
  assert.doesNotMatch(ok(await guest("GET", me.url("/models"))), /Ada Test/);
  ok(await me.call("PUT", me.api(`site/models/${me.model}`), {}));
  ok(await me.call("PUT", me.api(`models/${me.model}/status`), { status: "archived" }));
  assert.doesNotMatch(ok(await guest("GET", me.url("/models"))), /Ada Test/, "archived models are never shown");
});

test("photos are public only once they are on the live site", async () => {
  const me = await publishedSite();
  const guest = visitor();
  const { image } = ok(await me.call("POST", me.api("site/images"), await photo({ alt: 'Red "top" <b>' })), 201);
  const path = me.url(`/image/${image.id}`);
  assert.equal((await guest("GET", path)).status, 404);
  const mine = await me.call("GET", path);
  assert.deepEqual([mine.status, mine.headers.get("cache-control")], [200, "private, no-store"]);
  const [opening] = me.pages.home.sections;
  await savePage(me, me.pages.home, { sections: [{ ...opening, layout: "beside", image: image.id }, ...me.pages.home.sections.slice(1)] });
  ok(await publish(me));
  for (const size of ["", "-s"]) {
    const seen = await guest("GET", path + size);
    assert.deepEqual([seen.status, seen.headers.get("content-type")], [200, "image/webp"]);
  }
  const home = ok(await guest("GET", me.url()));
  assert.match(home, /alt="Red &quot;top&quot; &lt;b&gt;"/);
  assert.match(home, new RegExp(`width="${image.width}" height="${image.height}"`));
  assert.equal((await me.call("DELETE", me.api(`site/images/${image.id}`))).status, 409);
});

test("French pages, with English where a translation is missing", async () => {
  const me = await publishedSite("solo");
  const settings = { name: "Ada", french: true, email: "", phone: "", place: both(), instagram: "", theme: { colours: "leaf", accent: "", type: "plain", size: "calm", corners: "round" } };
  ok(await me.call("PUT", me.api("site"), { revision: await revision(me), settings }));
  ok(await publish(me));
  const guest = visitor();
  const page = ok(await guest("GET", me.url("/fr/about")));
  assert.match(page, /<h1[^>]*>About<\/h1>|<h1[^>]*>À propos<\/h1>/);
  assert.match(page, /<div lang="en"[^>]*><p[^>]*>First part\./);
  assert.match(page, new RegExp(`rel="alternate" href="[^"]*/m/${me.handle}/fr/about" hreflang="fr"`, "i"));
  assert.match(page, /"@type":"Person"/);
  assert.match(ok(await guest("GET", me.url("/fr/contact"))), /Envoyer le message/);
  assert.equal(ok(await guest("GET", me.url("/sitemap.xml"))).match(/<loc>/g).length, 8);
});

test("saved words can't become code", async () => {
  const me = await publishedSite();
  const nasty = "</script><script>alert(1)</script>";
  const [words] = me.pages.about.sections;
  const facts = { id: "q", type: "questions", heading: both(nasty), questions: [{ q: both(nasty), a: both(nasty) }] };
  await savePage(me, me.pages.about, { title: both(nasty), sections: [{ ...words, heading: both(nasty), body: both(nasty) }, facts] });
  ok(await publish(me));
  assert.doesNotMatch(ok(await visitor()("GET", me.url("/about"))), /<script>alert/);
});

test("search engines are told about a website once it is published", async () => {
  const [live, draft] = [await publishedSite(), await startedSite()];
  const robots = ok(await visitor()("GET", "/robots.txt"));
  assert.match(robots, new RegExp(`Sitemap: http://localhost:\\d+/m/${live.handle}/sitemap\\.xml`));
  assert.ok(!robots.includes(draft.handle) && /Sitemap: \S+:\d+\/sitemap\.xml/.test(robots));
});
