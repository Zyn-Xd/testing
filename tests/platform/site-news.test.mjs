import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { postSlug, postState } from "../../lib/platform/site/post-words.ts";
import { visitor } from "./helper.mjs";
import { both, ok, photo, publishedSite } from "./site-helper.mjs";
import { addPerson } from "./team-steps.mjs";

const today = todayIn("Europe/London");

test("titles become addresses, and the state is said in words", () => {
  assert.equal(postSlug("  Ada’s Été, in Paris — 2027!  "), "adas-ete-in-paris-2027");
  assert.equal(postSlug("???"), "");
  assert.ok(postSlug("a ".repeat(60)).length <= 60 && !postSlug("a ".repeat(60)).endsWith("-"));
  assert.equal(postState({ state: "live", publishOn: "2027-02-01" }, "2027-01-31"), "Waiting for its day");
});

test("news shows on its day, with its photo, and only then", async () => {
  const [me, other] = [await publishedSite(), await publishedSite()];
  const guest = visitor();
  const start = async (title) => ok(await me.call("POST", me.api("site/posts"), { title }), 201).id;
  const id = await start("New faces");
  await start("New faces");
  const { image } = ok(await me.call("POST", me.api("site/images"), await photo()), 201);
  const words = { title: both("New faces"), summary: both("Three people joined."), body: both("First <b>part</b>.\n\nSecond part."), slug: "New faces 2027", image: image.id };
  let revision = 1;
  const save = async (part, status = 200, from = me, call = me.call) => {
    const data = ok(await call("PUT", from.api(`site/posts/${id}`), { ...words, revision, ...part }), status);
    if (data.revision) revision = data.revision;
    return data;
  };
  const status = async (path) => (await guest("GET", me.url(path))).status;
  await save({ state: "live", publishOn: today, body: both() }, 400);
  await save({ state: "live", publishOn: "soon" }, 400);
  await save({ state: "live", publishOn: today, image: crypto.randomUUID() }, 404);
  await save({ state: "live", publishOn: today, slug: "new-faces-2" }, 409);
  await save({ state: "live", publishOn: today }, 404, other, other.call);
  await save({ state: "live", publishOn: today }, 403, me, (await addPerson(me, "booker")).call);

  assert.equal((await save({ state: "live", publishOn: addDays(today, 3) })).slug, "new-faces-2027");
  assert.deepEqual([await status("/news/new-faces-2027"), await status(`/image/${image.id}`)], [404, 404], "not before its day");
  assert.ok(!ok(await guest("GET", me.url())).includes(`/m/${me.handle}/news`));
  assert.ok(ok(await me.call("GET", me.url("/news/new-faces-2027?draft=1"))).includes("Second part."), "a manager can look");
  await save({ revision: 1, state: "live", publishOn: today }, 409);

  await save({ state: "live", publishOn: today });
  const page = ok(await guest("GET", me.url("/news/new-faces-2027")));
  assert.ok(page.includes("First &lt;b&gt;part&lt;/b&gt;.") && page.includes('content="Three people joined."') && page.includes("news.xml"));
  assert.equal(page.match(/<h1/g).length, 1);
  const article = JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1])["@graph"].find((part) => part["@type"] === "NewsArticle");
  assert.deepEqual([article.headline, article.datePublished, article.description, article.image.endsWith(`/image/${image.id}`)], ["New faces", today, "Three people joined.", true]);
  assert.equal(await status(`/image/${image.id}`), 200);
  assert.ok(ok(await guest("GET", me.url())).includes(`/m/${me.handle}/news`), "every page links to it now");
  assert.ok(ok(await guest("GET", me.url("/news"))).includes("Three people joined."));
  assert.match(ok(await guest("GET", me.url("/news.xml"))), /<title>New faces<\/title>/);
  assert.match(ok(await guest("GET", me.url("/sitemap.xml"))), /news\/new-faces-2027/);
  assert.equal((await me.call("DELETE", me.api(`site/images/${image.id}`))).status, 409, "its photo can't be deleted");
  assert.equal((await guest("GET", other.url("/news/new-faces-2027"))).status, 404);

  await save({ state: "draft", publishOn: today });
  assert.equal(await status("/news/new-faces-2027"), 404);
  for (const path of ["site/news", `site/news/${id}`]) ok(await me.call("GET", me.page(path)));
  ok(await me.call("DELETE", me.api(`site/posts/${id}`)));
  assert.equal((await me.call("GET", me.page(`site/news/${id}`))).status, 404);
});
