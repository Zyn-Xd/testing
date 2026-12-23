import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "./clients-db.mjs";
import { site, visitor } from "./helper.mjs";
import { ok, publishedSite } from "./site-helper.mjs";
import { addPerson } from "./team-steps.mjs";

const year = new Date().getFullYear();
const form = (part) => ({ lang: "en", name: "Noa Field", email: "Noa@Example.com", born_on: `${year - 25}-01-02`, city: "Leeds", height: "177.5", phone: "", link: "instagram.com/noa", message: "Hello", website: "", ...part });
const rows = (me) => sql("SELECT * FROM applications WHERE org_id = (SELECT id FROM orgs WHERE handle = ?) ORDER BY created_at", me.handle);
const open = async (me, part) => ok(await me.call("PUT", me.api("applications"), { open: true, youngest: 16, intro_en: "", intro_fr: "", ...part }));

test("the form is closed until a manager opens it", async () => {
  const me = await publishedSite();
  const path = `/api/m/${me.handle}/apply`;
  const guest = visitor();
  assert.equal((await guest("GET", me.url("/apply"))).status, 404);
  assert.equal((await guest("POST", path, form())).status, 404);
  assert.equal((await (await addPerson(me, "booker")).call("PUT", me.api("applications"), { open: true, youngest: 16 })).status, 403);
  await open(me, { intro_en: "We love new faces.", youngest: 17 });
  const page = ok(await guest("GET", me.url("/apply")));
  assert.ok(page.includes("We love new faces.") && page.includes("17 or older"));
  assert.ok(ok(await guest("GET", me.url())).includes(`/m/${me.handle}/apply`), "every page links to it");
  assert.equal((await guest("GET", me.url("/fr/apply"))).status, 404, "no French page on an English site");
});

test("applications are checked, and under-18s name a guardian", async () => {
  const me = await publishedSite();
  await open(me);
  const path = `/api/m/${me.handle}/apply`;
  const send = async (part) => (await visitor()("POST", path, form(part)));
  assert.equal((await send({ born_on: `${year - 15}-01-01` })).status, 400, "too young");
  assert.match((await send({ born_on: `${year - 17}-01-01` })).data.error, /guardian/);
  for (const bad of [{ email: "x" }, { height: "17" }, { link: "javascript:alert(1)" }, { born_on: "" }, { name: "" }]) assert.equal((await send(bad)).status, 400, JSON.stringify(bad));
  assert.equal(rows(me).length, 0);
  ok(await send({ born_on: `${year - 17}-01-01`, guardian_name: "Pat Field", guardian_email: "pat@example.com" }), 201);
  ok(await send({ name: "Adult", guardian_name: "Not needed", guardian_email: "junk" }), 201);
  ok(await send({ website: "https://spam.example" }), 201);
  assert.deepEqual(rows(me).map((r) => [r.name, r.email, r.link, r.guardian_name]), [["Noa Field", "noa@example.com", "https://instagram.com/noa", "Pat Field"], ["Adult", "noa@example.com", "https://instagram.com/noa", ""]]);
  const plain = await fetch(site + path, { method: "POST", redirect: "manual", headers: { origin: site, "content-type": "application/x-www-form-urlencoded", "cf-connecting-ip": "10.8.7.6" }, body: new URLSearchParams(form()) });
  assert.deepEqual([plain.status, plain.headers.get("location")], [303, `/m/${me.handle}/apply?sent=1#apply`]);
  assert.ok(ok(await visitor()("GET", me.url("/apply?sent=1"))).includes("Your application has arrived"));
});

test("accepting makes one model with what they wrote", async () => {
  const me = await publishedSite();
  const other = await publishedSite();
  await open(me);
  ok(await visitor()("POST", `/api/m/${me.handle}/apply`, form()), 201);
  const [{ id }] = rows(me);
  const path = me.api(`applications/${id}`);
  const booker = await addPerson(me, "booker");
  assert.ok(ok(await booker.call("GET", me.page("models/applications"))).includes("Noa Field"));
  assert.ok(ok(await booker.call("GET", me.page("todo"))).includes("Noa Field"));
  assert.equal((await other.call("PUT", other.api(`applications/${id}`), { status: "accepted" })).status, 404);
  assert.equal((await (await addPerson(me, "viewer")).call("GET", me.page("models/applications"))).status, 404);
  ok(await booker.call("PUT", path, { status: "declined" }));
  const both = await Promise.all([booker.call("PUT", path, { status: "accepted" }), me.call("PUT", path, { status: "accepted" })]);
  assert.deepEqual(both.map((a) => a.status).sort(), [200, 409]);
  const made = sql("SELECT m.name, m.email, d.city, d.born_on, d.notes, s.height FROM models m JOIN applications a ON a.model_id = m.id JOIN model_details d ON d.model_id = m.id JOIN model_measurements s ON s.model_id = m.id WHERE a.id = ?", id);
  assert.deepEqual(made.map((m) => [m.name, m.email, m.city, m.born_on, m.height]), [["Noa Field", "noa@example.com", "Leeds", `${year - 25}-01-02`, 177.5]]);
  assert.match(made[0].notes, /instagram/);
  assert.equal(sql("SELECT count(*) AS n FROM models WHERE org_id = (SELECT id FROM orgs WHERE handle = ?)", me.handle)[0].n, 2);
  ok(await booker.call("DELETE", path));
  assert.equal(rows(me).length, 0);
});
