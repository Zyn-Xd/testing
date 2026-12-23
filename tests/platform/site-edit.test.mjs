import assert from "node:assert/strict";
import { test } from "node:test";
import { lettering, styles, themeCss } from "../../lib/platform/site/theme.ts";
import { visitor, workspace } from "./helper.mjs";
import { addModel, both, ok, photo, publish, publishedSite, revision, savePage, startedSite } from "./site-helper.mjs";
import { addPerson } from "./team-steps.mjs";

test("starting a site makes four pages, once, and nothing is public", async () => {
  const me = await startedSite();
  assert.deepEqual(Object.keys(me.pages).sort(), ["about", "contact", "home", "roster"]);
  assert.equal((await me.call("POST", me.api("site"), {})).status, 409);
  assert.equal((await me.call("GET", me.url())).status, 404);
  assert.equal((await me.call("GET", me.url("/sitemap.xml"))).status, 404);
  const answer = await publish(me);
  assert.equal(answer.status, 400);
  assert.match(answer.data.error, /Finish this first/);
});

test("pages are saved, checked and protected from lost changes", async () => {
  const me = await startedSite();
  const { about } = me.pages;
  const saved = await savePage(me, about, { slug: "our-story", name: both("Our story", "Notre histoire") });
  assert.equal(ok(await me.call("GET", me.api(`site/pages/${about.id}`))).page.slug, "our-story");
  assert.equal((await me.call("PUT", me.api(`site/pages/${about.id}`), about)).status, 409, "an old revision");
  const refused = async (change, status = 400) => {
    const answer = await me.call("PUT", me.api(`site/pages/${about.id}`), { ...saved, ...change });
    assert.equal(answer.status, status, JSON.stringify([change, answer.data]).slice(0, 300));
  };
  const text = about.sections[0];
  await refused({ slug: "fr" });
  await refused({ slug: "a/b" });
  await refused({ slug: "contact" }, 409);
  await refused({ name: both() });
  await refused({ title: both("x".repeat(71)) });
  await refused({ sections: [{ ...text, type: "script" }] });
  await refused({ sections: [{ ...text, tone: "red;}" }] });
  await refused({ sections: [text, text] });
  await refused({ sections: Array.from({ length: 25 }, (_, i) => ({ ...text, id: `s${i}` })) });
  await refused({ sections: [{ id: "a", type: "action", heading: both("X"), text: both(), tone: "plain", button: { label: both("Go"), to: "javascript:alert(1)" } }] });
  await refused({ sections: [{ ...text, image: crypto.randomUUID() }] }, 404);
});

test("pages are added, ordered and deleted", async () => {
  const me = await startedSite();
  const { id } = ok(await me.call("POST", me.api("site/pages"), { kind: "custom", name: both("Terms"), slug: "terms" }), 201);
  assert.equal((await me.call("POST", me.api("site/pages"), { kind: "custom", name: both("Terms"), slug: "terms" })).status, 409);
  assert.equal((await me.call("POST", me.api("site/pages"), { kind: "home", name: both("Home"), slug: "home" })).status, 400);
  const ids = [id, ...Object.values(me.pages).map((p) => p.id)];
  ok(await me.call("PUT", me.api("site/order"), { pages: ids }));
  const html = ok(await me.call("GET", me.page("site")));
  assert.ok(html.indexOf(`pages/${id}`) < html.indexOf(`pages/${me.pages.home.id}`));
  assert.equal((await me.call("PUT", me.api("site/order"), { pages: ids.slice(1) })).status, 409);
  assert.equal((await me.call("PUT", me.api("site/order"), { pages: [...ids.slice(1), ids[1]] })).status, 409);
  assert.equal((await me.call("DELETE", me.api(`site/pages/${me.pages.home.id}`))).status, 409);
  ok(await me.call("DELETE", me.api(`site/pages/${id}`)));
  assert.equal((await me.call("GET", me.api(`site/pages/${id}`))).status, 404);
});

test("the look and details are checked", async () => {
  const me = await startedSite();
  const settings = { name: "Name", french: true, email: "a@example.com", phone: "+44 113 000 0000", place: both("Leeds"), instagram: "@some.name", theme: { colours: "sky", accent: "#EF4B32", type: "plain", size: "calm", corners: "round" } };
  const send = async (change, at) => me.call("PUT", me.api("site"), { revision: at ?? (await revision(me)), settings: { ...settings, ...change } });
  ok(await send({}));
  assert.equal((await send({}, 1)).status, 409, "an old revision");
  for (const bad of [{ theme: { ...settings.theme, accent: "#fff;}" } }, { theme: { ...settings.theme, colours: "constructor" } }, { email: "x" }, { phone: "<b>" }, { instagram: "a/b" }, { name: "" }]) assert.equal((await send(bad)).status, 400, JSON.stringify(bad));
});

test("photos are checked, described and kept while in use", async () => {
  const me = await startedSite();
  const upload = async (options) => me.call("POST", me.api("site/images"), await photo(options));
  const { image } = ok(await upload(), 201);
  assert.ok(image.width > 400 && image.height > 400);
  assert.equal((await upload({ alt: " " })).status, 400);
  assert.equal((await upload({ bytes: "<svg onload='alert(1)'/>", type: "image/webp" })).status, 400);
  assert.equal((await upload({ bytes: Buffer.alloc(1_300_000) })).status, 413);
  const [words] = me.pages.about.sections;
  let about = await savePage(me, me.pages.about, { sections: [{ ...words, image: image.id }] });
  assert.equal((await me.call("DELETE", me.api(`site/images/${image.id}`))).status, 409);
  about = await savePage(me, about, { sections: [words] });
  ok(await me.call("PUT", me.api(`site/images/${image.id}`), { alt_en: "New words", alt_fr: "Nouveaux mots" }));
  assert.equal((await me.call("PUT", me.api(`site/images/${image.id}`), { alt_en: "" })).status, 400);
  ok(await me.call("DELETE", me.api(`site/images/${image.id}`)));
  assert.equal(ok(await me.call("GET", me.api("site/images"))).images.length, 0);
});

test("a logo replaces the name at the top, and is kept while in use", async () => {
  const me = await publishedSite();
  const { image } = ok(await me.call("POST", me.api("site/images"), await photo({ alt: "Our logo" })), 201);
  const { settings } = { settings: { name: "Logo Test", french: false, email: "", phone: "", place: both(), instagram: "", theme: { colours: "sky", accent: "", type: "plain", size: "calm", corners: "round" } } };
  const save = async (logo) => me.call("PUT", me.api("site"), { revision: await revision(me), settings: { ...settings, logo } });
  assert.equal((await save(crypto.randomUUID())).status, 404);
  assert.equal((await save("../x")).status, 400);
  ok(await save(image.id));
  assert.equal((await me.call("DELETE", me.api(`site/images/${image.id}`))).status, 409);
  assert.ok(ok(await me.call("GET", me.page("site/look"))).includes(image.id));
  assert.ok(!ok(await visitor()("GET", me.url())).includes(image.id), "not before publishing");
  ok(await publish(me));
  assert.ok(ok(await visitor()("GET", me.url("/about"))).includes(`/m/${me.handle}/image/${image.id}-s`));
  ok(await visitor()("GET", `/m/${me.handle}/image/${image.id}-s`));
  ok(await save(""));
  assert.equal((await me.call("DELETE", me.api(`site/images/${image.id}`))).status, 409, "visitors still see it");
  ok(await publish(me));
  ok(await me.call("DELETE", me.api(`site/images/${image.id}`)));
});

test("another workspace gets a 404 for everything", async () => {
  const [me, other] = await Promise.all([startedSite(), startedSite()]);
  const { image } = ok(await other.call("POST", other.api("site/images"), await photo()), 201);
  const model = await addModel(other, "Someone Else");
  const theirs = other.pages.about.id;
  // Their ids through my own workspace.
  for (const [method, path, body] of [
    ["GET", `site/pages/${theirs}`], ["PUT", `site/pages/${theirs}`, other.pages.about], ["DELETE", `site/pages/${theirs}`],
    ["PUT", `site/images/${image.id}`, { alt_en: "x" }], ["DELETE", `site/images/${image.id}`], ["PUT", `site/models/${model}`, {}], ["DELETE", `site/models/${model}`],
  ]) assert.equal((await me.call(method, me.api(path), body)).status, 404, `${method} ${path}`);
  const [words] = me.pages.about.sections;
  assert.equal((await me.call("PUT", me.api(`site/pages/${me.pages.about.id}`), { ...me.pages.about, sections: [{ ...words, image: image.id }] })).status, 404);
  const kept = await savePage(me, me.pages.roster, { sections: [{ ...me.pages.roster.sections[0], show: "some", models: [model] }] });
  assert.deepEqual(ok(await me.call("GET", me.api(`site/pages/${kept.id}`))).page.sections[0].models, [], "someone else's model is left out");
  // Their workspace from my account.
  for (const [method, path, body] of [["PUT", "site", {}], ["POST", "site/pages", {}], ["GET", "site/images"], ["POST", "site/publish", {}], ["DELETE", "site/publish"], ["PUT", "site/order", {}]]) assert.equal((await me.call(method, other.api(path), body)).status, 404, `${method} ${path}`);
  for (const path of ["site", "site/photos", `site/pages/${theirs}`]) assert.equal((await me.call("GET", other.page(path))).status, 404, path);
  assert.equal((await me.call("GET", other.url("?draft=1"))).status, 404);
  assert.equal((await me.call("GET", other.url(`/image/${image.id}`))).status, 404);
  assert.equal(ok(await other.call("GET", other.api(`site/pages/${theirs}`))).page.name.en, "About");
});

test("only people who manage the workspace can open the website", async () => {
  const me = await startedSite();
  const booker = await addPerson(me, "booker");
  assert.equal((await booker.call("GET", me.page("site"))).status, 404);
  assert.equal((await booker.call("GET", me.url("?draft=1"))).status, 404);
  assert.equal((await booker.call("DELETE", me.api("site/publish"))).status, 403);
  assert.equal((await booker.call("PUT", me.api("site/order"), { pages: [] })).status, 403);
});

test("the studio pages open", async () => {
  const me = await workspace();
  assert.match(ok(await me.call("GET", me.page("site"))), /Start your website/);
  for (const path of ["site/photos", "site/models", "site/messages", "site/versions"]) ok(await me.call("GET", me.page(path)));
  const site = await startedSite();
  for (const path of ["site/look", "site/photos", "site/models", "site/versions", ...Object.values(site.pages).map((p) => `site/pages/${p.id}`)]) ok(await site.call("GET", site.page(path)));
});

test("every style can be saved, and its lettering reaches the page", async () => {
  const me = await startedSite();
  const page = await me.call("GET", me.page("site/look"));
  for (const { name, theme } of styles) {
    assert.ok(page.data.includes(`>${name}</span>`), name);
    const settings = { name: "Test site", french: false, email: "", phone: "", place: both(), instagram: "", theme };
    ok(await me.call("PUT", me.api("site"), { revision: await revision(me), settings }));
    const { data } = await me.call("GET", `${me.url()}?draft=1`);
    assert.ok(data.includes(`/fonts/${lettering[theme.type].file}.woff2`), `${name}: font`);
    assert.ok(data.includes(themeCss(theme)), `${name}: colours and lettering`);
  }
});
