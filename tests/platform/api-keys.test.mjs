import assert from "node:assert/strict";
import { test } from "node:test";
import { exampleOf, parts, scopeKeys } from "../../lib/platform/api/parts.ts";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";
import { moneyWorkspace } from "./money-seed.mjs";
import { addPerson } from "./team-steps.mjs";

const today = todayIn("Europe/London");
const everything = [...scopeKeys];
const makeKey = async (me, scopes = everything, call = me.call) => {
  const answer = await call("POST", me.api("team/keys"), { name: "Accounts", scopes, until: addDays(today, 30) });
  assert.equal(answer.status, 201, JSON.stringify(answer.data));
  assert.match(answer.data.key, /^studio_[0-9a-f]{64}$/);
  return answer.data.key;
};
/** Reads as a program would: no cookies and no origin. */
const reader = (key) => { const call = visitor(); return (path = "", method = "GET") => call(method, `/api/v1${path}`, undefined, { origin: "", ...(key && { authorization: `Bearer ${key}` }) }); };
const refused = (answer, status, code) => { assert.equal(answer.status, status, JSON.stringify(answer.data)); assert.deepEqual([Object.keys(answer.data), Object.keys(answer.data.error), answer.data.error.code], [["error"], ["code", "message"], code]); };
const all = async (read, path) => { const found = []; for (let cursor = ""; cursor !== null; ) { const { status, data } = await read(`${path}${path.includes("?") ? "&" : "?"}${cursor && `cursor=${cursor}`}`); assert.equal(status, 200, JSON.stringify(data)); found.push(...data.data); cursor = data.next_cursor; } return found; };

test("a key reads its own workspace, with exactly the fields in the guide", async () => {
  const [me, other] = [await moneyWorkspace(), await moneyWorkspace()];
  const invoice = await me.issued("invoice", {});
  await other.issued("invoice", {});
  const read = reader(await makeKey(me));
  assert.deepEqual((await read()).data, { workspace: `Test ${me.handle.slice(2)}`, key: "Accounts", scopes: ["bookings", "models", "clients", "money"], works_until: addDays(today, 30), parts: ["models", "bookings", "clients", "invoices"] });
  for (const [name, part] of Object.entries(parts)) {
    const { status, data, headers } = await read(`/${name}`);
    assert.equal(status, 200, name);
    assert.match(headers.get("cache-control"), /no-store/);
    assert.equal(headers.get("access-control-allow-origin"), null);
    assert.equal(data.data.length, 1, `${name}: only ours`);
    assert.deepEqual(Object.keys(data.data[0]), Object.keys(exampleOf(part, scopeKeys)), name);
    assert.deepEqual((await read(`/${name}/${data.data[0].id}`)).data, { data: data.data[0] });
  }
  const booking = (await read(`/bookings/${me.ids.job}`)).data.data;
  assert.deepEqual([booking.client_name, booking.fees], ["Test client", [{ id: me.ids.model, name: "Test model", amount: 100001 }]]);
  assert.deepEqual([(await read(`/invoices/${invoice}`)).data.data.total, (await read(`/invoices/${invoice}`)).data.data.number], [60000, "INV-0001"]);
  for (const [name, id] of [["models", other.ids.model], ["bookings", other.ids.job], ["clients", other.ids.client], ["models", me.ids.job]]) refused(await read(`/${name}/${id}`), 404, "not_found");
  const draft = await me.draft();
  refused(await read(`/invoices/${draft}`), 404, "not_found");
});

test("a key reads only what it was given", async () => {
  const me = await moneyWorkspace();
  const read = reader(await makeKey(me, ["bookings"]));
  const { data } = await read("/bookings");
  assert.ok(!("fees" in data.data[0]) && !JSON.stringify(data).includes("100001"));
  for (const part of ["models", "clients", "invoices"]) { refused(await read(`/${part}`), 403, "not_allowed"); refused(await read(`/${part}/${me.ids.client}`), 403, "not_allowed"); }
  refused(await read("/users"), 404, "not_found");
  refused(await read("/__proto__"), 404, "not_found");
  for (const method of ["POST", "PUT", "DELETE", "PATCH"]) refused(await read("/bookings", method), 405, "read_only");
  for (const query of ["limit=0", "limit=101", "limit=x", "cursor=nonsense", "updated_since=yesterday", "sort=name", "org=x"]) refused(await read(`/bookings?${query}`), 400, "bad_request");
});

test("a wrong, ended or cancelled key opens nothing, and nor does being signed in", async () => {
  const me = await moneyWorkspace();
  const key = await makeKey(me);
  refused(await me.call("GET", "/api/v1/bookings"), 401, "no_key");
  for (const wrong of ["", "studio_", key.slice(0, -1), `${key}0`, `studio_${"0".repeat(64)}`, key.slice(7)]) refused(await reader(wrong)("/bookings"), 401, "no_key");
  sql("UPDATE api_keys SET expires_on = ? WHERE org_id = ?", addDays(today, -1), me.ids.org);
  refused(await reader(key)("/bookings"), 401, "no_key");
  sql("UPDATE api_keys SET expires_on = ? WHERE org_id = ?", today, me.ids.org);
  assert.equal((await reader(key)("/bookings")).status, 200, "it works through its last day");
  const [{ id, hash, used_at }] = sql("SELECT id, hash, used_at FROM api_keys WHERE org_id = ?", me.ids.org);
  assert.ok(!key.includes(hash) && used_at > 0);
  const page = (await me.call("GET", me.page("team/connections"))).data;
  assert.ok(page.includes("Accounts") && !page.includes(key) && !page.includes(hash));
  assert.ok(!JSON.stringify((await me.call("GET", me.api("team/backup"))).data).includes(hash));
  assert.equal((await me.call("DELETE", me.api(`team/keys/${id}`))).status, 200);
  refused(await reader(key)("/bookings"), 401, "no_key");
});

test("only managers make keys, and a key stops with its maker", async () => {
  const [me, other] = [await moneyWorkspace(), await moneyWorkspace()];
  const [manager, second, booker] = [await addPerson(me, "manager"), await addPerson(me, "manager"), await addPerson(me, "booker")];
  const ask = (call, body) => call("POST", me.api("team/keys"), { name: "x", scopes: ["bookings"], until: today, ...body });
  assert.equal((await ask(booker.call)).status, 403);
  for (const page of ["team/connections", "team/connections/api"]) assert.equal((await booker.call("GET", me.page(page))).status, 404);
  for (const bad of [{ scopes: [] }, { scopes: ["users"] }, { scopes: "bookings" }, { name: "" }, { until: "2020-01-01" }, { until: addDays(today, 800) }]) assert.equal((await ask(me.call, bad)).status, 400, JSON.stringify(bad));
  const [lowered, left] = [await makeKey(me, everything, manager.call), await makeKey(me, everything, second.call)];
  assert.ok((await me.call("GET", me.page("team/notices"))).data.includes("made a key that lets another program read this workspace"));
  const [{ id }] = sql("SELECT id FROM api_keys WHERE org_id = ? LIMIT 1", me.ids.org);
  assert.equal((await other.call("DELETE", other.api(`team/keys/${id}`))).status, 404);
  const role = (to) => me.call("PUT", me.api(`team/members/${manager.id}`), { role: to });
  assert.equal((await role("booker")).status, 200);
  refused(await reader(lowered)(), 401, "no_key");
  assert.equal((await role("manager")).status, 200);
  refused(await reader(lowered)(), 401, "no_key");
  assert.equal((await reader(left)()).status, 200);
  assert.equal((await me.call("DELETE", me.api(`team/members/${second.id}`))).status, 200);
  refused(await reader(left)(), 401, "no_key");
});

test("pages neither miss nor repeat, even when a hundred things change at once", async () => {
  const me = await moneyWorkspace();
  sql("INSERT INTO clients (id, org_id, name, created_at, updated_at) WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 120) SELECT lower(hex(randomblob(16))), ?, 'C' || i, 5, 5 + i / 60 FROM n", me.ids.org);
  const read = reader(await makeKey(me));
  const found = await all(read, "/clients?limit=7");
  assert.deepEqual([found.length, new Set(found.map((c) => c.id)).size], [121, 121]);
  assert.deepEqual(found.map((c) => c.updated_at), found.map((c) => c.updated_at).toSorted());
  assert.equal((await all(read, "/clients?updated_since=2020-01-01")).length, 0);
});

test("what is kept beside a record still counts as a change to it", async () => {
  const me = await moneyWorkspace();
  const read = reader(await makeKey(me));
  const { org, client, model, job } = me.ids;
  const invoice = await me.issued("invoice", {});
  const since = async (part) => (await all(read, `/${part}?updated_since=2001-01-01`)).map((row) => row.id);
  const old = (table) => sql(`UPDATE ${table} SET updated_at = 5 WHERE org_id = ?`, org);
  const changes = [
    ["money_documents", "invoices", invoice, () => me.send("POST", `documents/${invoice}/payments`, { kind: "payment", amount: 1000, paid_on: today, method: "Card", note: "" })],
    ["models", "models", model, () => sql("INSERT INTO model_labels (model_id, org_id, kind, label) VALUES (?, ?, 'tag', 'New')", model, org)],
    ["models", "models", model, () => sql("INSERT INTO model_measurements (model_id, org_id, taken_on, height) VALUES (?, ?, ?, 178)", model, org, today)],
    ["jobs", "bookings", job, () => sql("UPDATE jobs SET client_id = NULL WHERE id = ?", job)],
    ["jobs", "bookings", job, () => sql("DELETE FROM job_models WHERE job_id = ?", job)],
  ];
  for (const [table, part, id, change] of changes) {
    old(table);
    assert.deepEqual(await since(part), [], part);
    const answer = await change();
    if (answer?.status) assert.ok(answer.status < 300, JSON.stringify(answer.data));
    assert.deepEqual(await since(part), [id], `${part}: ${change}`);
  }
  assert.equal((await read(`/invoices/${invoice}`)).data.data.owed, 59000);
  assert.equal((await read(`/clients/${client}`)).status, 200);
});

test("measurements are only sent for someone known to be 18", async () => {
  const me = await moneyWorkspace();
  const read = reader(await makeKey(me, ["models"]));
  const { org, model } = me.ids;
  sql("INSERT INTO model_measurements (model_id, org_id, taken_on, height) VALUES (?, ?, '2026-01-01', 178)", model, org);
  sql("INSERT INTO model_details (model_id, org_id, phone, notes) VALUES (?, ?, '07700 900123', 'Private words')", model, org);
  const birthday = (years) => `${Number(today.slice(0, 4)) - years}${today.slice(4) === "-02-29" ? "-02-28" : today.slice(4)}`;
  const sent = async (born) => { sql("UPDATE model_details SET born_on = ? WHERE model_id = ?", born, model); const answer = (await read(`/models/${model}`)).data; assert.ok(!/07700|Private|born/.test(JSON.stringify(answer))); return answer.data.measurements; };
  assert.equal(await sent(null), null);
  assert.equal(await sent(addDays(birthday(18), 1)), null, "18 tomorrow");
  assert.equal((await sent(birthday(18))).height, 178, "18 today");
});

test("a key that is used too much has to wait, and others don't", async () => {
  const me = await moneyWorkspace();
  const [busy, calm] = [reader(await makeKey(me)), reader(await makeKey(me))];
  assert.equal((await busy()).status, 200);
  sql("UPDATE api_keys SET window_uses = 119 WHERE org_id = ? AND window_uses = 1", me.ids.org);
  assert.equal((await busy()).status, 200);
  const stopped = await busy();
  refused(stopped, 429, "too_many");
  const wait = Number(stopped.headers.get("retry-after"));
  assert.ok(wait > 0 && wait <= 60, String(wait));
  assert.equal((await calm()).status, 200);
  sql("UPDATE api_keys SET window_at = window_at - 61000 WHERE org_id = ?", me.ids.org);
  assert.equal((await busy()).status, 200);
});

test("the guide and the page of connections say what is there", async () => {
  const me = await moneyWorkspace();
  const guide = (await me.call("GET", me.page("team/connections/api"))).data;
  for (const [name, part] of Object.entries(parts)) { assert.ok(guide.includes(`/api/v1/${name}?limit=2`), name); for (const field of Object.keys(part.fields)) assert.ok(guide.includes(`<code>${field}</code>`), field); }
  assert.match((await me.call("GET", me.page("team/connections"))).data, /Nothing is open to anyone outside the team/);
  assert.equal((await me.call("POST", me.api(`models/${me.ids.model}/card-links`), { until: today })).status, 201);
  await addPerson(me, "booker");
  const page = (await me.call("GET", me.page("team/connections"))).data;
  assert.ok(page.includes("One model’s card: photos and measurements.") && page.includes(me.page("team/links")) && !page.includes("Invite to the team"), "a used invite is closed");
});
