import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { sql } from "./clients-db.mjs";
import { visitor, workspace } from "./helper.mjs";

const orgId = (me) => sql("SELECT id FROM orgs WHERE handle = ?", me.handle)[0].id;
const userId = (me) => sql("SELECT id FROM users WHERE email = ?", me.email)[0].id;
/** Someone else, who can use `me`'s workspace with this role. */
async function colleague(me, role) {
  const other = await workspace();
  sql("INSERT INTO members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)", orgId(me), userId(other), role, Date.now());
  return other;
}
const blank = { name: "Acme", type: "brand", email: "", website: "", phone: "", source: "", notes: "", tags: "" };
async function add(me, part = {}) {
  const made = await me.call("POST", me.api("clients"), { ...blank, ...part });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  return made.data.id;
}
const ok = async (promise, status = 200) => {
  const answer = await promise;
  assert.equal(answer.status, status, JSON.stringify(answer.data).slice(0, 300));
  return answer.data;
};
const page = (me, path) => ok(me.call("GET", me.page(path)));

test("add, find, change, archive and restore", async () => {
  const me = await workspace();
  const id = await add(me, { name: "Zebra House", type: "magazine", email: "HELLO@zebra.test", website: "zebra.test", phone: "020 7946 0000", source: "A friend", notes: "Pays late", tags: "Beauty, print, beauty" });
  await add(me, { name: "Other Place", type: "photographer" });
  const seen = await page(me, `clients/${id}`);
  for (const text of ["Zebra House", "hello@zebra.test", "https://zebra.test", "A friend", "Pays late", "Beauty, print"]) assert.ok(seen.includes(text), text);
  const lists = async (query, yes) => assert.equal((await page(me, `clients?${query}`)).includes(`clients/${id}`), yes, query);
  for (const query of ["", "q=zebra", "q=HELLO%40", "type=magazine", "tag=BEAUTY", "status=all"]) await lists(query, true);
  for (const query of ["q=100%25", "type=brand", "tag=other", "status=archived", "page=9"]) await lists(query, false);

  await ok(me.call("PUT", me.api(`clients/${id}`), { ...blank, name: "Zebra Two", type: "casting", tags: "new" }));
  const changed = await page(me, `clients/${id}`);
  assert.ok(changed.includes("Zebra Two") && !changed.includes("Pays late") && !changed.includes("Beauty, print"));
  await ok(me.call("PUT", me.api(`clients/${id}/status`), { status: "archived" }));
  await lists("", false);
  await lists("status=archived", true);
  await ok(me.call("PUT", me.api(`clients/${id}/status`), { status: "active" }));
  await lists("", true);
});

test("bad input is refused", async () => {
  const me = await workspace();
  for (const part of [{ name: "" }, { name: "x".repeat(121) }, { type: "toString" }, { email: "nope" }, { website: "javascript:alert(1)" }, { website: "localhost" }, { phone: "call me" }, { notes: "x".repeat(4001) }, { tags: Array.from({ length: 21 }, (_, i) => i).join() }])
    await ok(me.call("POST", me.api("clients"), { ...blank, ...part }), 400);
  const id = await add(me);
  await ok(me.call("POST", me.api(`clients/${id}/log`), { kind: "call", day: "2026-02-30", summary: "x" }), 400);
  await ok(me.call("POST", me.api(`clients/${id}/tasks`), { title: "x", due_on: "" }), 400);
  await ok(me.call("PUT", me.api(`clients/${id}/billing`), { terms_days: 366 }), 400);
  await ok(me.call("PUT", me.api(`clients/${id}/status`), { status: "gone" }), 400);
});

test("there is always one main contact", async () => {
  const me = await workspace();
  const id = await add(me);
  const path = me.api(`clients/${id}/contacts`);
  const mains = () => sql("SELECT name FROM client_contacts WHERE client_id = ? AND main = 1", id).map((row) => row.name);
  const first = (await ok(me.call("POST", path, { name: "First" }), 201)).id;
  const second = (await ok(me.call("POST", path, { name: "Second", email: "two@acme.test" }), 201)).id;
  assert.deepEqual(mains(), ["First"]);
  await ok(me.call("PUT", `${path}/${second}`, { name: "Second", main: true }));
  assert.deepEqual(mains(), ["Second"]);
  await ok(me.call("POST", path, { name: "Third", main: true }), 201);
  assert.deepEqual(mains(), ["Third"]);
  await ok(me.call("DELETE", `${path}/${first}`));
  await ok(me.call("DELETE", `${path}/${sql("SELECT id FROM client_contacts WHERE client_id = ? AND main = 1", id)[0].id}`));
  assert.deepEqual(mains(), ["Second"]);
  assert.ok((await page(me, "clients?q=second")).includes(`clients/${id}`));
});

test("log and follow-ups", async () => {
  const me = await workspace();
  const helper = await colleague(me, "booker");
  const stranger = await workspace();
  const id = await add(me, { name: "Follow Me" });
  const log = me.api(`clients/${id}/log`);
  const entry = (await ok(me.call("POST", log, { kind: "meeting", day: "2026-03-01", summary: "Met at the studio" }), 201)).id;
  await ok(me.call("PUT", `${log}/${entry}`, { kind: "call", day: "2026-03-02", summary: "Rang instead" }));
  assert.ok((await page(me, `clients/${id}`)).includes("Rang instead"));
  await ok(me.call("DELETE", `${log}/${entry}`));
  await ok(me.call("DELETE", `${log}/${entry}`), 404);

  const tasks = me.api(`clients/${id}/tasks`);
  await ok(me.call("POST", tasks, { title: "x", due_on: "2020-01-01", assignee_id: userId(stranger) }), 404);
  const task = (await ok(me.call("POST", tasks, { title: "Send the cards", due_on: "2020-01-01", assignee_id: userId(helper) }), 201)).id;
  await ok(me.call("POST", tasks, { title: "Far away", due_on: "2999-01-01" }), 201);
  const shows = async (query, text, yes) => assert.equal((await page(me, `clients/tasks?${query}`)).includes(text), yes, `${query} ${text}`);
  await shows("", "Send the cards", true);
  await shows("", "Far away", false);
  await shows("when=all", "Far away", true);
  await shows(`who=${userId(helper)}`, "Send the cards", true);
  await shows(`who=${userId(me)}`, "Send the cards", false);
  await shows("who=nobody&when=all", "Far away", true);
  await ok(helper.call("PUT", `${tasks}/${task}`, { done: true }));
  await shows("", "Send the cards", false);
  await ok(me.call("PUT", `${tasks}/${task}`, { done: false }));
  await shows("", "Send the cards", true);
  await ok(me.call("PUT", me.api(`clients/${id}/status`), { status: "archived" }));
  await shows("", "Send the cards", false);
});

test("bookings show on the client's page", async () => {
  const me = await workspace();
  const id = await add(me);
  sql("INSERT INTO jobs (id, org_id, client_id, title, starts_on, created_at, updated_at) VALUES (?, ?, ?, 'Spring campaign', '2026-04-01', 1, 1)", randomUUID(), orgId(me), id);
  assert.ok((await page(me, `clients/${id}`)).includes("Spring campaign"));
});

test("roles: billing needs money, changes need write", async () => {
  const me = await workspace();
  const [booker, viewer] = await Promise.all([colleague(me, "booker"), colleague(me, "viewer")]);
  const id = await add(me, { name: "Billed" });
  const secret = { address: "1 Hidden Street", tax_number: "GB-SECRET-9", terms_days: 45 };
  await ok(me.call("PUT", me.api(`clients/${id}/billing`), secret));
  const other = await add(me, { name: "Billed" });
  const seenBy = async (who) => {
    const parts = [who.call("GET", me.page(`clients/${id}`)), who.call("GET", me.api("clients/export"))];
    if (who !== viewer) parts.push(who.call("GET", me.page(`clients/${id}/merge?from=${other}`)));
    return (await Promise.all(parts)).map((answer) => { assert.equal(answer.status, 200); return answer.data; });
  };
  for (const text of await seenBy(me)) assert.ok(text.includes("GB-SECRET-9"));
  for (const who of [booker, viewer]) for (const text of await seenBy(who)) assert.ok(!text.includes("SECRET") && !text.includes("Hidden Street"));
  await ok(booker.call("PUT", me.api(`clients/${id}/billing`), secret), 403);

  for (const [method, path, body] of [["POST", "clients", blank], ["PUT", `clients/${id}`, blank], ["PUT", `clients/${id}/status`, { status: "archived" }], ["POST", `clients/${id}/contacts`, { name: "x" }], ["POST", `clients/${id}/log`, {}], ["POST", `clients/${id}/tasks`, {}], ["POST", `clients/${id}/merge`, { from: other }], ["POST", "clients/import", { file: "Name\nA" }]])
    await ok(viewer.call(method, me.api(path), body), 403);
  for (const path of ["clients/new", "clients/import", `clients/${id}/edit`, `clients/${id}/merge`]) await ok(viewer.call("GET", me.page(path)), 404);

  // The merged client's old billing is also only for people with money.
  await ok(me.call("PUT", me.api(`clients/${other}/billing`), { address: "Old SECRET address" }));
  await ok(booker.call("POST", me.api(`clients/${id}/merge`), { from: other }));
  assert.ok((await page(me, `clients/${id}`)).includes("Old SECRET address"));
  assert.ok(!(await ok(booker.call("GET", me.page(`clients/${id}`)))).includes("SECRET"));
});

test("another workspace gets a 404 for everything", async () => {
  const [me, other] = await Promise.all([workspace(), workspace()]);
  const mine = await add(me);
  const theirs = await add(other, { name: "Private Name" });
  const make = async (part, body) => (await ok(other.call("POST", other.api(`clients/${theirs}/${part}`), body), 201)).id;
  const task = { title: "x", due_on: "2026-01-01" };
  const entry = { kind: "call", day: "2026-01-01", summary: "x" };
  const kids = { contacts: [await make("contacts", { name: "x" }), { name: "y" }], log: [await make("log", entry), entry], tasks: [await make("tasks", task), task] };
  for (const path of [`clients/${theirs}`, `clients/${theirs}/edit`, `clients/${theirs}/merge`, `clients/${mine}/merge?from=${theirs}`]) await ok(me.call("GET", me.page(path)), 404);
  await ok(me.call("GET", other.page("clients")), 404);
  await ok(me.call("GET", other.api("clients/export")), 404);
  await ok(visitor()("GET", me.api("clients/export")), 401);
  // Through my own workspace's address, and theirs.
  for (const api of [me.api, other.api]) {
    await ok(me.call("PUT", api(`clients/${theirs}`), blank), 404);
    await ok(me.call("PUT", api(`clients/${theirs}/status`), { status: "archived" }), 404);
    await ok(me.call("PUT", api(`clients/${theirs}/billing`), {}), 404);
    await ok(me.call("POST", api(`clients/${mine}/merge`), { from: theirs }), 404);
    await ok(me.call("POST", api(`clients/${theirs}/merge`), { from: mine }), 404);
    for (const [part, [id, body]] of Object.entries(kids)) {
      await ok(me.call("POST", api(`clients/${theirs}/${part}`), body), 404);
      for (const client of [theirs, mine]) {
        await ok(me.call("PUT", api(`clients/${client}/${part}/${id}`), body), 404);
        await ok(me.call("DELETE", api(`clients/${client}/${part}/${id}`)), 404);
      }
    }
  }
  assert.ok(!(await page(me, "clients?status=all")).includes("Private Name"));
  assert.ok((await page(other, `clients/${theirs}`)).includes("Private Name"));
});
