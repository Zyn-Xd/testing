import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";
import { addModel, both, ok, photo, publish, publishedSite, savePage, startedSite } from "./site-helper.mjs";
import { addPerson } from "./team-steps.mjs";

const button = (en = "", to = "") => ({ label: both(en), to });
const every = (image) => [
  { id: "a1", type: "opening", heading: both("Main heading"), text: both(), layout: "words", image: "", button: button() },
  { id: "a2", type: "statement", heading: both(), words: both("Few words, <b>large</b>."), align: "centre", tone: "strong" },
  { id: "a3", type: "split", heading: both("Half and half"), body: both("Beside a photo."), image, side: "right", tone: "tinted", button: button("Mail us", "mailto:a@example.com") },
  { id: "a4", type: "services", heading: both("What we do"), intro: both(), layout: "list", services: [{ name: both("Casting"), text: both("We cast."), image }] },
  { id: "a5", type: "steps", heading: both("How"), intro: both(), tone: "plain", steps: [{ name: both("Write"), text: both("Say hello.") }, { name: both("Meet"), text: both() }] },
  { id: "a6", type: "team", heading: both("People"), intro: both(), people: [{ name: "Robin Sample", role: both("Booker"), text: both(), image: "" }] },
  { id: "a7", type: "clients", heading: both("Clients"), intro: both(), tone: "plain", clients: [{ name: "Sample Coats", image: "" }, { name: "With a logo", image }] },
  { id: "a8", type: "hours", heading: both("Visit"), address: both("1 Sample Street\nLeeds"), days: [{ name: both("Monday"), hours: both("9 to 5") }], note: both("Closed on holidays."), tone: "plain" },
  { id: "a9", type: "photos", heading: both("A row"), layout: "row", photos: [{ image, caption: both("First") }] },
  { id: "b1", type: "news", heading: both("Nothing out yet"), intro: both(), count: 3 },
  { id: "b2", type: "calls", heading: both("No roles open"), intro: both(), count: 6 },
];

test("every new section is saved, published and drawn", async () => {
  const me = await publishedSite();
  const { image } = ok(await me.call("POST", me.api("site/images"), await photo()), 201);
  const sections = every(image.id);
  await savePage(me, me.pages.about, { sections });
  assert.deepEqual(ok(await me.call("GET", me.api(`site/pages/${me.pages.about.id}`))).page.sections, sections, "nothing is lost on the way");
  ok(await publish(me));
  const guest = visitor();
  const html = ok(await guest("GET", me.url("/about")));
  for (const words of ["Few words, &lt;b&gt;large&lt;/b&gt;.", "Beside a photo.", "mailto:a@example.com", "We cast.", "Say hello.", "Robin Sample", "Sample Coats", 'alt="With a logo"', "1 Sample Street", "9 to 5", "Closed on holidays.", "First"]) assert.ok(html.includes(words), words);
  assert.match(html, /<ol[^>]*>.*Write.*Meet.*<\/ol>/s);
  assert.match(html, /role="region" aria-label="A row" tabindex="0"/i);
  assert.equal(html.match(/<h1/g).length, 1);
  assert.ok(!html.includes("Nothing out yet") && !html.includes("No roles open"), "empty sections aren't shown");
  ok(await guest("GET", `/m/${me.handle}/image/${image.id}`));
  assert.equal((await me.call("DELETE", me.api(`site/images/${image.id}`))).status, 409, "a photo in a new section is in use");

  // News shows by itself once it is out.
  const { id } = ok(await me.call("POST", me.api("site/posts"), { title: "A sample story" }), 201);
  ok(await me.call("PUT", me.api(`site/posts/${id}`), { revision: 1, state: "live", slug: "a-sample-story", publishOn: "2026-01-02", title: both("A sample story"), summary: both("Short."), body: both("Long."), image: "" }));
  const after = ok(await guest("GET", me.url("/about")));
  assert.ok(after.includes("Nothing out yet") && after.includes(`/m/${me.handle}/news/a-sample-story`));
});

test("new sections are checked on the server", async () => {
  const me = await startedSite();
  const { about } = me.pages;
  const good = Object.fromEntries(every("").map((s) => [s.type, s]));
  const refused = async (section, status = 400) => {
    const answer = await me.call("PUT", me.api(`site/pages/${about.id}`), { ...about, sections: [section] });
    assert.equal(answer.status, status, JSON.stringify([section.type, answer.data]).slice(0, 200));
  };
  await refused({ ...good.statement, align: "right;}" });
  await refused({ ...good.statement, words: both("x".repeat(401)) });
  await refused({ ...good.split, button: button("Go", "javascript:alert(1)") });
  await refused({ ...good.split, button: button("Go", "site:admin") });
  await refused({ ...good.split, image: crypto.randomUUID() }, 404);
  await refused({ ...good.services, services: Array.from({ length: 21 }, () => good.services.services[0]) });
  await refused({ ...good.services, services: [{ name: both("A"), text: both(), image: crypto.randomUUID() }] }, 404);
  await refused({ ...good.team, people: [{ ...good.team.people[0], image: "../x" }] });
  await refused({ ...good.clients, clients: "all" });
  await refused({ ...good.news, count: 7 });
  await refused({ ...good.calls, count: 0 });
  await refused({ ...good.hours, days: Array.from({ length: 15 }, () => good.hours.days[0]) });
  const models = me.pages.roster.sections[0];
  await refused({ ...models, limit: 201 });
  await refused({ ...models, show: "board", board: "x".repeat(41) });
});

test("a hidden section stays in the draft and away from visitors", async () => {
  const me = await publishedSite();
  const [words] = me.pages.about.sections;
  const secret = { id: "s2", type: "text", heading: both("Coming soon"), body: both(), image: "", side: "left", tone: "plain", hidden: true };
  me.pages.about = await savePage(me, me.pages.about, { sections: [secret, words] });
  ok(await publish(me), 200);
  const html = ok(await visitor()("GET", me.url("/about")));
  assert.ok(!html.includes("Coming soon"));
  assert.match(html, /<h1[^>]*>About<\/h1>/, "the first shown heading is the page's");
  assert.equal(ok(await me.call("GET", me.api(`site/pages/${me.pages.about.id}`))).page.sections[0].hidden, true);
  await savePage(me, me.pages.about, { sections: [{ ...words, hidden: true }] });
  assert.match((await publish(me)).data.error, /every section is hidden/);
});

test("a section is copied to the end of another page", async () => {
  const [me, other] = await Promise.all([startedSite(), startedSite()]);
  const [words] = me.pages.about.sections;
  const to = me.api(`site/pages/${me.pages.contact.id}/sections`);
  const { id } = ok(await me.call("POST", to, { section: { ...words, heading: both("Copied") } }), 201);
  const { page } = ok(await me.call("GET", me.api(`site/pages/${me.pages.contact.id}`)));
  assert.deepEqual([page.sections.length, page.sections[1].id, page.sections[1].heading.en, page.revision], [2, id, "Copied", 2]);
  assert.notEqual(id, words.id);
  assert.equal((await me.call("POST", to, { section: { ...words, type: "x" } })).status, 400);
  assert.equal((await me.call("POST", to, { section: { ...words, image: crypto.randomUUID() } })).status, 404);
  const theirs = me.api(`site/pages/${other.pages.about.id}/sections`);
  assert.equal((await me.call("POST", theirs, { section: words })).status, 404);
  assert.equal((await me.call("POST", other.api(`site/pages/${other.pages.about.id}/sections`), { section: words })).status, 404);
  assert.equal((await visitor()("POST", to, {})).status, 401);
  assert.equal((await (await addPerson(me, "booker")).call("POST", to, { section: words })).status, 403);
  await savePage(me, page, { sections: Array.from({ length: 24 }, (_, i) => ({ ...words, id: `s${i}` })) });
  assert.equal((await me.call("POST", to, { section: words })).status, 409, "a full page");
});

test("the editor's preview shows unsaved changes to the person typing, and nobody else", async () => {
  const [me, other] = await Promise.all([publishedSite(), startedSite()]);
  const { about } = me.pages;
  const [words] = about.sections;
  const put = (body, call = me.call) => call("PUT", me.api("site/preview"), body);
  ok(await put({ page: { ...about, sections: [{ ...words, body: both("Only typed so far.") }] } }));
  const at = me.url(`/about?draft=1&edit=${about.id}`);
  const html = ok(await me.call("GET", at));
  assert.ok(html.includes("Only typed so far.") && html.includes(`data-section="${words.id}"`) && !html.includes("Draft preview."));
  const draft = ok(await me.call("GET", me.url("/about?draft=1")));
  assert.ok(!draft.includes("Only typed so far.") && !draft.includes("data-section"));
  assert.ok(!(await visitor()("GET", at)).data.includes("Only typed so far."));
  const manager = await addPerson(me, "manager");
  assert.ok(!ok(await manager.call("GET", at)).includes("Only typed so far."), "a colleague sees the saved draft");

  const settings = { name: "Typed name", french: false, email: "", phone: "", place: both(), instagram: "", theme: { colours: "sky", accent: "", type: "plain", size: "calm", corners: "round" } };
  ok(await put({ settings }));
  assert.ok(ok(await me.call("GET", me.url("?draft=1&edit=look"))).includes("Typed name"));
  assert.equal((await put({ settings: { ...settings, name: "" } })).status, 400);
  assert.equal((await put({ page: other.pages.about })).status, 404);
  assert.equal((await put({}, visitor())).status, 401);
  assert.equal((await put({}, other.call)).status, 404);
  assert.equal((await put({}, (await addPerson(me, "booker")).call)).status, 403);
});

test("a list of models shows one board, a few of them, or a button to the rest", async () => {
  const me = await publishedSite();
  const names = ["Bea Board", "Cleo Board", "Dora Board"];
  for (const name of names) ok(await me.call("PUT", me.api(`site/models/${await addModel(me, name)}`), { board: "Women" }));
  const [list] = me.pages.home.sections.filter((s) => s.type === "models");
  const show = async (part) => { me.pages.home = await savePage(me, me.pages.home, { sections: [me.pages.home.sections[0], { ...list, ...part }] }); return ok(await me.call("GET", me.url("?draft=1"))); };
  const board = await show({ show: "board", board: "Women", limit: 2, button: button("See everyone", `page:${me.pages.roster.id}`) });
  assert.ok(board.includes("Bea Board") && board.includes("Cleo Board") && !board.includes("Dora Board") && !board.includes("Ada Test"));
  assert.ok(board.includes("See everyone"));
  ok(await publish(me));
  await show({ show: "board", board: "Men" });
  assert.match((await publish(me)).data.error, /which nobody is on/);
});

test("open castings show only the roles advertised, for as long as they are open", async () => {
  const me = await publishedSite();
  await savePage(me, me.pages.about, { sections: [every("").at(-1)] });
  ok(await publish(me));
  const { id } = ok(await me.call("POST", me.api("castings"), { title: "Private campaign", brief: "Private brief", location: "Leeds", roles: [{ name: "Runner", wanted: 1, needs: "" }, { name: "Unlisted role", wanted: 1, needs: "" }] }), 201);
  const [role] = sql("SELECT id FROM casting_roles WHERE casting_id = ? ORDER BY position", id).map((r) => r.id);
  ok(await me.call("PUT", me.api(`castings/${id}/calls/${role}`), { title_en: "Runners wanted", title_fr: "", words_en: "You run daily.", words_fr: "", closes_on: addDays(todayIn("Europe/London"), 10) }));
  const guest = visitor();
  const about = async () => ok(await guest("GET", me.url("/about")));
  assert.ok(!(await about()).includes("Runners wanted"), "a draft casting isn't public");
  ok(await me.call("PUT", me.api(`castings/${id}/status`), { status: "open" }));
  const open = await about();
  assert.ok(open.includes("Runners wanted") && open.includes(`/m/${me.handle}/apply?role=${role}`));
  for (const hidden of ["Private campaign", "Private brief", "Unlisted role"]) assert.ok(!open.includes(hidden), hidden);
  sql("UPDATE casting_calls SET closes_on = ? WHERE role_id = ?", addDays(todayIn("Europe/London"), -2), role);
  assert.ok(!(await about()).includes("Runners wanted"), "a closed one is gone");
});
