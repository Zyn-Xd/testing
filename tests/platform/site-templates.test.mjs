import assert from "node:assert/strict";
import { test } from "node:test";
import { visitor } from "./helper.mjs";
import { addModel, both, ok, photo, publish, publishedSite, revision, savePage, startedSite } from "./site-helper.mjs";

test("a page can start from a ready-made layout, which can't be published until it is filled in", async () => {
  const me = await publishedSite();
  const add = (template, slug) => me.call("POST", me.api("site/pages"), { template, name: both(template), slug });
  const made = {};
  for (const template of ["about", "become", "contact", "services", "roster"]) made[template] = ok(await add(template, `new-${template}`), 201).id;
  assert.equal((await add("home", "second-home")).status, 400);
  assert.equal((await add("nothing", "nothing")).status, 400);
  const { page } = ok(await me.call("GET", me.api(`site/pages/${made.services}`)));
  assert.equal(page.sections.at(-1).button.to, `page:${me.pages.contact.id}`, "its button finds the contact page");
  // Saving it as it is must work, whatever the layout.
  for (const id of Object.values(made)) { const one = ok(await me.call("GET", me.api(`site/pages/${id}`))).page; await savePage(me, one, {}); ok(await me.call("GET", me.url(`/${one.slug}?draft=1`))); }
  assert.match((await publish(me)).data.error, /Finish this first/);
  const html = ok(await me.call("GET", me.page("site")));
  assert.match(html, /still has words to replace: \[Replace: /);
  assert.match(html, /form to join, which is closed/);
  ok(await me.call("GET", me.page(`site/pages/${made.become}`)));
});

test("search words, the shared photo and keeping a page out of search engines", async () => {
  const me = await publishedSite();
  const { image } = ok(await me.call("POST", me.api("site/images"), await photo({ alt: "A shared photo" })), 201);
  const save = async (part) => { me.pages.about = await savePage(me, me.pages.about, part); ok(await publish(me)); return ok(await visitor()("GET", me.url("/about"))); };
  assert.equal((await me.call("PUT", me.api(`site/pages/${me.pages.about.id}`), { ...me.pages.about, share: crypto.randomUUID() })).status, 404);
  const shared = await save({ share: image.id, title: both("Our people"), description: both("Who we are.") });
  assert.match(shared, new RegExp(`property="og:image" content="[^"]*/m/${me.handle}/image/${image.id}"`));
  assert.ok(shared.includes("<title>Our people</title>") && !shared.includes("noindex"));
  assert.equal((await me.call("DELETE", me.api(`site/images/${image.id}`))).status, 409);
  const hidden = await save({ noindex: true });
  assert.match(hidden, /name="robots" content="noindex/);
  const map = ok(await visitor()("GET", me.url("/sitemap.xml")));
  assert.ok(!map.includes("/about<") && map.includes("/contact<"));
  assert.doesNotMatch(await save({ noindex: undefined, share: undefined }), /noindex/);
});

test("own colours, shapes and layouts are saved, and unreadable ones refused", async () => {
  const me = await startedSite();
  const theme = { colours: "gallery", accent: "", type: "journal", size: "calm", corners: "square" };
  const save = async (part) => me.call("PUT", me.api("site"), { revision: await revision(me), settings: { name: "Shapes", french: false, email: "", phone: "", place: both(), instagram: "", theme: { ...theme, ...part } } });
  const refused = await save({ own: { page: "#ffffff", ink: "#cccccc" } });
  assert.equal(refused.status, 400);
  assert.match(refused.data.error, /at least 4\.5 is needed/);
  for (const bad of [{ own: { page: "#fff;}", ink: "#000000" } }, { own: { page: "#ffffff" } }, { header: "x" }, { spacing: 3 }, { buttons: "10px" }, { mode: "" }]) assert.equal((await save(bad)).status, 400, JSON.stringify(bad));
  for (const [header, footer] of [["centre", "large"], ["quiet", "centre"], ["line", "line"]]) {
    ok(await save({ own: { page: "#f4e9e1", ink: "#2b0f1a" }, buttons: "soft", spacing: "airy", header, footer }));
    const html = ok(await me.call("GET", me.url("?draft=1")));
    assert.ok(html.includes("--page:light-dark(#f4e9e1,#f4e9e1)") && html.includes("--button-corner:10px") && html.includes("Shapes"), header);
  }
  ok(await me.call("GET", me.page("site/look")));
});

test("visitors filter models by public details only", async () => {
  const me = await publishedSite();
  const add = async (name, shows, sizes, bornOn) => {
    const id = await addModel(me, name);
    ok(await me.call("PUT", me.api(`models/${id}/measurements`), { takenOn: "2026-01-02", height: null, chest: null, waist: null, hips: null, inseam: null, shoe: null, hair: "", eyes: "", ...sizes }));
    if (bornOn) ok(await me.call("PUT", me.api(`models/${id}`), { name, email: "", phone: "", pronouns: "", bornOn, city: "", languages: "", notes: "", tags: [], skills: [] }));
    ok(await me.call("PUT", me.api(`site/models/${id}`), { shows }));
  };
  await add("Tall Red", "sizes", { height: 181, hair: "Red", eyes: "Green" });
  await add("Short Black", "sizes", { height: 168, hair: "Black", eyes: "Brown" });
  await add("Private Blonde", "photo", { height: 175, hair: "Blonde", eyes: "Hazel" });
  await add("Young Silver", "sizes", { height: 172, hair: "Silver", eyes: "Grey" }, "2012-05-05");
  const guest = visitor();
  const look = async (query = "") => ok(await guest("GET", me.url(`/models${query}`)));
  assert.equal(me.pages.roster.sections[0].filters, true, "a new models page has them from the start");
  const all = await look();
  assert.ok(all.includes('name="hair"') && all.includes('value="Red"') && all.includes('name="from"'));
  for (const secret of ["Blonde", "Hazel", "Silver", "Grey"]) assert.ok(!all.includes(`value="${secret}`), secret);
  assert.ok(!all.includes("Hazel"));
  assert.ok(all.includes("Private Blonde") && all.includes("Young Silver"));
  const red = await look("?hair=Red&from=175");
  assert.ok(red.includes("Tall Red") && red.includes("1 model") && !red.includes("Short Black") && !red.includes("Private Blonde") && !red.includes("Young Silver"));
  const nobody = await look("?hair=Red&eyes=Brown");
  assert.match(nobody, /Nobody here matches that/);
  assert.ok(!(await look("?from=174&to=176")).includes("Private Blonde</"), "a private height can't be found by trying");
});

test("a hidden section's photo stops opening for visitors, unless something else shows it", async () => {
  const me = await publishedSite();
  const { image } = ok(await me.call("POST", me.api("site/images"), await photo({ alt: "A private photo" })), 201);
  const [words] = me.pages.about.sections;
  const row = (hidden, id = "row1") => ({ id, type: "photos", heading: both("Photos"), layout: "even", photos: [{ image: image.id, caption: both() }], ...(hidden && { hidden: true }) });
  const save = async (sections, part = {}) => { me.pages.about = await savePage(me, me.pages.about, { sections: [words, ...sections], share: undefined, ...part }); ok(await publish(me)); };
  const see = async (call, status) => assert.equal((await call("GET", me.url(`/image/${image.id}`))).status, status);
  await save([row(false)]);
  await see(visitor(), 200);
  await save([row(true)]);
  await see(visitor(), 404);
  await see(me.call, 200);
  await save([row(true), row(false, "row2")]);
  await see(visitor(), 200);
  await save([row(true)], { share: image.id });
  await see(visitor(), 200);
});
