// Model photos and measurements outside the studio: a client's private link, and the public website.
import assert from "node:assert/strict";
import { test } from "node:test";
import { addMember, sql } from "./castings-data.mjs";
import { visitor, workspace } from "./helper.mjs";
import { addModel, both, ok, publishedSite, revision, startedSite } from "./site-helper.mjs";

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
async function addPhoto(me, model, book = "portfolio") {
  const form = new FormData();
  form.set("book", book);
  form.set("big", new Blob([jpeg]), "a.jpg");
  form.set("small", new Blob([jpeg]), "b.jpg");
  return ok(await me.call("POST", me.api(`models/${model}/photos`), form), 201).id;
}
const born = (me, model, name, years) => me.call("PUT", me.api(`models/${model}`), { name, bornOn: `${new Date().getUTCFullYear() - years}-01-01` });
const measure = (me, model) => me.call("PUT", me.api(`models/${model}/measurements`), { takenOn: "2026-01-02", height: 178, chest: null, waist: null, hips: null, inseam: null, shoe: 40, hair: "Copper", eyes: "" });

test("a client's link shows photos and measurements, and only of people in the package", async () => {
  const me = await workspace();
  const [adult, young, outside] = [await addModel(me, "Ada Adult"), await addModel(me, "Yui Young"), await addModel(me, "Olu Outside")];
  const [front, digital, youngFront, youngDigital, hidden] = [await addPhoto(me, adult), await addPhoto(me, adult, "digitals"), await addPhoto(me, young), await addPhoto(me, young, "digitals"), await addPhoto(me, outside)];
  for (const model of [adult, young]) ok(await measure(me, model));
  ok(await born(me, adult, "Ada Adult", 30));
  ok(await born(me, young, "Yui Young", 16));
  const { id } = ok(await me.call("POST", me.api("castings/packages"), { title: "Faces", intro: "", client_id: null, casting_id: null, models: [{ model_id: adult, note: "" }, { model_id: young, note: "" }] }), 201);
  const links = me.api(`castings/packages/${id}/links`);
  const { path } = ok(await me.call("POST", links, { name: "A", days: 7 }), 201);
  const client = visitor();
  const page = ok(await client("GET", path));
  for (const shown of [front, digital, youngFront, "178 cm", "Copper"]) assert.ok(page.includes(shown), shown);
  assert.equal(page.split("178 cm").length - 1 > 0 && page.indexOf("178 cm") < page.indexOf("Yui Young"), true);
  assert.equal(page.slice(page.indexOf("Yui Young")).split("</ol>")[0].includes("178 cm"), false, "no measurements under 18");
  for (const secret of [youngDigital, hidden, "minor", "bornOn"]) assert.equal(page.includes(secret), false, secret);

  const status = async (photo, at = path) => (await client("GET", `/api${at}/photos/${photo}`)).status;
  const seen = await client("GET", `/api${path}/photos/${front}?size=small`);
  assert.deepEqual([seen.status, seen.headers.get("content-type"), seen.headers.get("cache-control")], [200, "image/jpeg", "private, max-age=300"]);
  assert.deepEqual([await status(digital), await status(youngFront), await status(youngDigital), await status(hidden), await status("nope"), await status(front, `/s/castings/${"0".repeat(64)}`)], [200, 200, 404, 404, 404, 404]);
  const staff = ok(await me.call("GET", me.page(`castings/packages/${id}`)));
  assert.match(staff, /digitals and measurements are left out/);

  ok(await me.call("PUT", me.api(`models/${adult}/status`), { status: "archived" }));
  assert.equal(await status(front), 404, "archived");
  ok(await me.call("PUT", me.api(`models/${adult}/status`), { status: "active" }));
  sql("UPDATE package_links SET cancelled_at = 1 WHERE package_id = ?", id);
  assert.equal(await status(front), 404, "cancelled");
  sql("UPDATE package_links SET cancelled_at = NULL, expires_at = 1 WHERE package_id = ?", id);
  assert.equal(await status(front), 404, "ended");
});

test("the website shows only what staff chose", async () => {
  const me = await publishedSite();
  const guest = visitor();
  const [front, second, digital] = [await addPhoto(me, me.model), await addPhoto(me, me.model), await addPhoto(me, me.model, "digitals")];
  ok(await measure(me, me.model));
  ok(await me.call("PUT", me.api(`models/${me.model}/photos/${digital}`), { cover: true }));
  const look = async () => {
    const page = ok(await guest("GET", me.url("/models")));
    return [page.includes("Ada Test"), page.includes(front), page.includes("178 cm"), page.includes(digital) || page.includes(second), (await guest("GET", me.url(`/model-photo/${front}`))).status];
  };
  const show = (shows) => me.call("PUT", me.api(`site/models/${me.model}`), { shows });
  assert.deepEqual(await look(), [true, false, false, false, 404], "only a name until someone chooses more");
  ok(await show("photo"));
  assert.deepEqual(await look(), [true, true, false, false, 200]);
  ok(await show("sizes"));
  assert.deepEqual(await look(), [true, true, true, false, 200]);
  for (const photo of [second, digital]) assert.equal((await guest("GET", me.url(`/model-photo/${photo}`))).status, 404);
  assert.equal((await show("everything")).status, 400);
  assert.match(ok(await me.call("GET", me.page("site/models"))), /Name, photo and measurements/);

  ok(await born(me, me.model, "Ada Test", 16));
  assert.deepEqual(await look(), [true, false, false, false, 404], "a name only under 18");
  ok(await born(me, me.model, "Ada Test", 30));
  ok(await me.call("DELETE", me.api(`site/models/${me.model}`)));
  assert.deepEqual(await look(), [false, false, false, false, 404]);
});

test("a model's own page needs its own choice, and shows portfolio photos only", async () => {
  const me = await publishedSite();
  const guest = visitor();
  const [front, second, digital] = [await addPhoto(me, me.model), await addPhoto(me, me.model), await addPhoto(me, me.model, "digitals")];
  ok(await measure(me, me.model));
  const path = me.url(`/model/${me.model}`);
  const show = (body, model = me.model) => me.call("PUT", me.api(`site/models/${model}`), body);
  const statuses = async () => Promise.all([path, me.url(`/model-photo/${front}`), me.url(`/model-photo/${second}`), me.url(`/model-photo/${second}-s`), me.url(`/model-photo/${digital}`)].map(async (at) => (await guest("GET", at)).status));
  const listed = async () => [ok(await guest("GET", me.url("/models"))), ok(await guest("GET", me.url("/sitemap.xml")))].map((text) => text.includes(`/model/${me.model}`));

  ok(await show({ shows: "sizes" }));
  assert.deepEqual([await statuses(), await listed()], [[404, 200, 404, 404, 404], [false, false]], "the older choices open nothing new");
  assert.equal((await show({ shows: "name", page: true })).status, 400);

  ok(await show({ shows: "photo", page: true }));
  assert.deepEqual([await statuses(), await listed()], [[200, 200, 200, 200, 404], [true, true]]);
  const page = ok(await guest("GET", path));
  assert.match(page, /<h1[^>]*>Ada Test<\/h1>/);
  assert.match(page, new RegExp(`<title>Ada Test, ${me.workspace}</title>`));
  assert.match(page, new RegExp(`rel="canonical" href="[^"]*${path}"`));
  assert.match(page, new RegExp(`href="${me.url("/contact")}\\?about=${me.model}#contact"`));
  assert.ok(page.includes(front) && page.includes(second) && !page.includes(digital));
  assert.equal(page.includes("178 cm"), false, "measurements were not chosen");
  const trail = JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1])["@graph"].find((part) => part["@type"] === "BreadcrumbList").itemListElement;
  assert.deepEqual(trail.map(({ name, item }) => [name, new URL(item).pathname]), [[me.workspace, me.url()], [me.pages.roster.name.en, me.url("/models")], ["Ada Test", path]]);
  ok(await show({ shows: "sizes", page: true }));
  assert.match(ok(await guest("GET", path)), /178 cm/);
  assert.equal((await guest("GET", me.url(`/fr/model/${me.model}`))).status, 404, "no French on this site");

  const other = await addModel(me, "Olu Other");
  const face = await addPhoto(me, other);
  ok(await show({ shows: "photo" }, other));
  assert.equal(ok(await guest("GET", path)).includes(other), false, "only models with a page are next to each other");
  ok(await show({ shows: "photo", page: true }, other));
  const together = ok(await guest("GET", path));
  assert.ok(together.includes(`/model/${other}`) && together.includes(face));

  ok(await born(me, me.model, "Ada Test", 16));
  assert.deepEqual([await statuses(), await listed()], [[404, 404, 404, 404, 404], [false, false]], "under 18");
  ok(await born(me, me.model, "Ada Test", 30));
  ok(await me.call("PUT", me.api(`models/${me.model}/status`), { status: "archived" }));
  assert.deepEqual(await statuses(), [404, 404, 404, 404, 404], "archived");
  ok(await me.call("PUT", me.api(`models/${me.model}/status`), { status: "active" }));
  ok(await show({ shows: "sizes" }));
  assert.deepEqual(await statuses(), [404, 200, 404, 404, 404], "the page can be taken away again");
});

test("a model's page tells their story, only while they have one", async () => {
  const me = await publishedSite();
  await addPhoto(me, me.model);
  const about = { bio_en: "Ada grew up <b>by the sea</b>.", bio_fr: "", instagram: "@ada.test", credits: [{ year: 2024, title: "Winter coats", client: "Acme" }, { year: 2025, title: "Spring cover", client: "" }] };
  const save = (body, who = me.call) => who("PUT", me.api(`models/${me.model}/about`), body);
  ok(await save(about));
  const path = me.url(`/model/${me.model}`);
  assert.equal((await visitor()("GET", path)).status, 404);
  assert.ok(!ok(await visitor()("GET", me.url("/models"))).includes("by the sea"));
  ok(await me.call("PUT", me.api(`site/models/${me.model}`), { shows: "photo", page: true }));
  const page = ok(await visitor()("GET", path));
  assert.ok(page.includes("Ada grew up &lt;b&gt;by the sea") && page.includes("instagram.com/ada.test/") && page.includes("Selected work"));
  assert.match(page, /<meta name="description" content="Ada grew up/);
  assert.ok(page.indexOf("Spring cover") < page.indexOf("Winter coats"), "newest first");
  for (const bad of [{ instagram: "a/b" }, { bio_fr: "Seule", bio_en: "" }, { credits: [{ year: 1200, title: "x" }] }, { credits: [{ year: 2020, title: "" }] }]) assert.equal((await save({ ...about, ...bad })).status, 400, JSON.stringify(bad));
  assert.equal((await save(about, (await publishedSite()).call)).status, 404);
  ok(await save({ bio_en: "", bio_fr: "", instagram: "", credits: [] }));
  assert.ok(!ok(await visitor()("GET", path)).includes("Selected work"));
});

test("a model's page can be previewed before publishing, by managers only", async () => {
  const me = await startedSite();
  const model = await addModel(me, "Ada Test");
  const photos = [await addPhoto(me, model), await addPhoto(me, model)];
  ok(await me.call("PUT", me.api(`site/models/${model}`), { shows: "photo", page: true }));
  const path = me.url(`/model/${model}`);
  const draft = ok(await me.call("GET", `${path}?draft=1`));
  assert.match(draft, /noindex/);
  assert.match(draft, new RegExp(`href="[^"]*\\?draft=1&amp;about=${model}#contact"`));
  assert.equal((await visitor()("GET", path)).status, 404);
  assert.equal((await visitor()("GET", `${path}?draft=1`)).data.includes("Ada Test"), false);
  for (const photo of photos) assert.deepEqual([(await me.call("GET", me.url(`/model-photo/${photo}`))).status, (await visitor()("GET", me.url(`/model-photo/${photo}`))).status], [200, 404]);

  const settings = { name: "Ada", french: true, email: "", phone: "", place: both(), instagram: "", theme: { colours: "leaf", accent: "", type: "plain", size: "calm", corners: "round" } };
  ok(await me.call("PUT", me.api("site"), { revision: await revision(me), settings }));
  const french = ok(await me.call("GET", me.url(`/fr/model/${model}?draft=1`)));
  assert.match(french, /Se renseigner sur Ada Test/);
  assert.ok(french.includes(`${path}?draft=1`), "a link to the English page");
});

test("before publishing, only managers get the photo, and other workspaces can't change it", async () => {
  const me = await startedSite();
  const other = await workspace();
  const model = await addModel(me, "Ada Test");
  const front = await addPhoto(me, model);
  const at = `site/models/${model}`;
  ok(await me.call("PUT", me.api(at), { shows: "photo" }));
  const path = me.url(`/model-photo/${front}`);
  const mine = await me.call("GET", path);
  assert.deepEqual([mine.status, mine.headers.get("cache-control")], [200, "private, no-store"]);
  assert.deepEqual([(await visitor()("GET", path)).status, (await other.call("GET", path)).status], [404, 404]);
  assert.deepEqual([(await other.call("PUT", me.api(at), { shows: "sizes" })).status, (await other.call("PUT", other.api(at), { shows: "sizes" })).status], [404, 404]);
  addMember(me.handle, other.email, "booker");
  assert.equal((await other.call("PUT", me.api(at), { shows: "sizes" })).status, 403);
});
