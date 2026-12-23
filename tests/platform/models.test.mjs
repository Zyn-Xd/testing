import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { before, test } from "node:test";
import { visitor, workspace } from "./helper.mjs";

const folder = new URL("../../.cloudflare/state/v3/d1/miniflare-D1DatabaseObject/", import.meta.url);
/** Writes straight to the local database, for what other modules own: roles and bookings. */
function sql(text, ...values) {
  const file = readdirSync(folder).find((name) => /^[0-9a-f]{64}\.sqlite$/.test(name));
  const db = new DatabaseSync(new URL(file, folder), { timeout: 10_000 });
  try { return db.prepare(text).all(...values); } finally { db.close(); }
}
const ok = (answer, status = 200) => {
  assert.equal(answer.status, status, JSON.stringify(answer.data).slice(0, 300));
  return answer.data;
};
const later = (days) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const yearsAgo = (years) => `${new Date().getUTCFullYear() - years}-01-01`;
const add = async (org, details) => ok(await org.call("POST", org.api("models"), details), 201).id;
const names = async (org, query) => ok(await org.call("GET", org.api(`models?${query}`))).models.map((m) => m.name);
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const photo = (book = "portfolio", big = jpeg, small = jpeg) => {
  const form = new FormData();
  form.append("book", book);
  form.append("big", new Blob([big]), "a.jpg");
  form.append("small", new Blob([small]), "b.jpg");
  return form;
};

let mine;
let other;
let viewer;
before(async () => {
  let watcher;
  [mine, other, watcher] = await Promise.all([workspace(), workspace(), workspace()]);
  sql("INSERT INTO members (org_id, user_id, role, created_at) SELECT o.id, u.id, 'viewer', 0 FROM orgs o, users u WHERE o.handle = ? AND u.email = ?", mine.handle, watcher.email);
  viewer = watcher.call;
});

test("add, read, edit and change status", async () => {
  const id = await add(mine, { name: "Ada Lane", email: "ADA@example.com", phone: "+44 1", bornOn: yearsAgo(30), city: "Leeds", tags: ["Curve", "curve", "New face"], skills: ["Swimming"], notes: "Private note" });
  const url = mine.api(`models/${id}`);
  const { model } = ok(await mine.call("GET", url));
  assert.deepEqual([model.name, model.status, model.minor, model.tags, model.skills], ["Ada Lane", "active", false, ["Curve", "New face"], ["Swimming"]]);
  assert.deepEqual(model.private, { email: "ada@example.com", phone: "+44 1", bornOn: yearsAgo(30), notes: "Private note" });
  ok(await mine.call("PUT", url, { name: "Ada Lane-Hill", city: "York", tags: ["Runway"] }));
  const changed = ok(await mine.call("GET", url)).model;
  assert.deepEqual([changed.name, changed.city, changed.tags, changed.skills, changed.private.bornOn], ["Ada Lane-Hill", "York", ["Runway"], [], null]);
  for (const [status, found] of [["paused", 1], ["archived", 0], ["active", 1]]) {
    ok(await mine.call("PUT", `${url}/status`, { status }));
    assert.equal((await names(mine, "search=lane-hill")).length, found, status);
    assert.equal((await names(mine, `search=lane-hill&status=${status}`)).length, 1);
  }
  assert.deepEqual(sql("SELECT action FROM activity WHERE subject_id = ? ORDER BY created_at, rowid", id).map((r) => r.action), ["added the model", "changed the details of", "paused", "archived", "made active"]);
});

test("bad details are refused", async () => {
  const id = await add(mine, { name: "Checks" });
  const refused = async (method, path, body) => assert.equal((await mine.call(method, mine.api(path), body)).status, 400, JSON.stringify(body));
  for (const part of [{ name: " " }, { name: "x".repeat(121) }, { email: "nope" }, { bornOn: later(5) }, { bornOn: "2001-02-30" }, { tags: ["a,b"] }, { tags: "a" }, { skills: Array(21).fill("x") }]) await refused("POST", "models", { name: "X", ...part });
  for (const part of [{}, { height: 17 }, { height: 170.2 }, { height: "170" }, { height: 170, takenOn: later(3) }]) await refused("PUT", `models/${id}/measurements`, { takenOn: later(-2), ...part });
  for (const part of [{ endsOn: later(1) }, { note: "" }, { kind: "x" }]) await refused("POST", `models/${id}/dates`, { kind: "travel", startsOn: later(2), endsOn: later(3), note: "Rome", ...part });
  await refused("PUT", `models/${id}/status`, { status: "gone" });
  for (const query of ["status=x", "heightMin=abc", "from=2027-01-05&to=2027-01-01"]) await refused("GET", `models?${query}`);
  assert.match((await mine.call("GET", mine.page("models?heightMin=abc"))).data, /isn’t a number we can use/);
});

test("measurements keep a dated history", async () => {
  const id = await add(mine, { name: "Measured" });
  const url = mine.api(`models/${id}/measurements`);
  ok(await mine.call("PUT", url, { takenOn: "2026-03-01", height: 175, waist: 62.5, hair: "Brown" }));
  ok(await mine.call("PUT", url, { takenOn: "2026-01-01", height: 175, waist: 61 }));
  ok(await mine.call("PUT", url, { takenOn: "2026-03-01", height: 175, waist: 63, hair: "Black" }));
  const read = async () => ok(await mine.call("GET", mine.api(`models/${id}`))).model.measurements;
  assert.deepEqual((await read()).map((m) => [m.takenOn, m.waist, m.hair]), [["2026-03-01", 63, "Black"], ["2026-01-01", 61, ""]]);
  ok(await mine.call("DELETE", `${url}/2026-03-01`));
  assert.equal((await mine.call("DELETE", `${url}/2026-03-01`)).status, 404);
  assert.deepEqual((await read()).map((m) => m.waist), [61]);
});

test("people who can only look don't get private details", async () => {
  const id = await add(mine, { name: "Young Person", email: "secret-address@example.com", phone: "07000 111222", bornOn: yearsAgo(15), notes: "Private words" });
  ok(await mine.call("POST", mine.api(`models/${id}/dates`), { kind: "unavailable", startsOn: later(3), endsOn: later(4), note: "Hospital visit" }), 201);
  const url = mine.api(`models/${id}`);
  const seen = ok(await viewer("GET", url)).model;
  assert.equal(seen.private, null);
  assert.equal(seen.minor, true);
  assert.equal(seen.dates[0].note, null);
  const pages = await Promise.all([url, mine.api("models"), mine.page("models"), mine.page(`models/${id}`), mine.page(`models/${id}/card`)].map((path) => viewer("GET", path)));
  for (const page of pages) {
    const text = JSON.stringify(ok(page));
    for (const secret of ["secret-address", "111222", yearsAgo(15), "Private words", "Hospital visit"]) assert.ok(!text.includes(secret), secret);
  }
  assert.match(pages[2].data, /Under 18/);
  assert.match(pages[3].data, /Under 18/);
  assert.deepEqual(ok(await viewer("GET", mine.api("models?search=secret-address"))).models, []);
  assert.deepEqual(await names(mine, "search=secret-address"), ["Young Person"]);
  assert.equal((await viewer("GET", mine.page(`models/${id}/edit`))).status, 404);
  const tries = [["POST", mine.api("models"), { name: "X" }], ["PUT", url, { name: "X" }], ["PUT", `${url}/status`, { status: "archived" }], ["PUT", `${url}/measurements`, {}], ["POST", `${url}/dates`, {}], ["POST", `${url}/photos`, photo()]];
  for (const [method, path, body] of tries) assert.equal((await viewer(method, path, body)).status, 403, path);
});

test("photos: upload, order, cover, move and delete", async () => {
  const id = await add(mine, { name: "Pictured" });
  const url = mine.api(`models/${id}/photos`);
  const read = async () => ok(await mine.call("GET", mine.api(`models/${id}`))).model;
  const ids = [];
  for (let i = 0; i < 3; i++) ids.push(ok(await mine.call("POST", url, photo()), 201).id);
  assert.deepEqual([(await read()).coverId, (await read()).photos.map((p) => p.id)], [ids[0], ids]);

  const order = [ids[2], ids[0], ids[1]];
  ok(await mine.call("PUT", url, { book: "portfolio", ids: order }));
  assert.deepEqual((await read()).photos.map((p) => p.id), order);
  for (const wrong of [order.slice(1), [ids[0], ids[0], ids[1]], [...order.slice(1), "x"]]) assert.equal((await mine.call("PUT", url, { book: "portfolio", ids: wrong })).status, 409);

  ok(await mine.call("PUT", `${url}/${ids[1]}`, { cover: true }));
  ok(await mine.call("PUT", `${url}/${ids[1]}`, { book: "digitals" }));
  const moved = await read();
  assert.deepEqual([moved.coverId, moved.photos.at(-1)], [ids[1], { id: ids[1], book: "digitals", onCard: 0 }]);

  const picture = await mine.call("GET", `${url}/${ids[1]}?size=small`);
  assert.deepEqual([picture.status, picture.headers.get("content-type"), picture.headers.get("cache-control")], [200, "image/jpeg", "private, max-age=3600"]);
  assert.equal((await viewer("GET", `${url}/${ids[1]}`)).status, 200);
  assert.equal((await visitor()("GET", `${url}/${ids[1]}`)).status, 401);
  assert.equal((await other.call("GET", `${url}/${ids[1]}`)).status, 404);

  ok(await mine.call("DELETE", `${url}/${ids[1]}`));
  assert.equal((await read()).coverId, ids[2]);
  assert.equal(sql("SELECT count(*) AS n FROM model_photo_files WHERE photo_id = ?", ids[1])[0].n, 0);

  assert.equal((await mine.call("POST", url, photo("portfolio", Buffer.from("<svg onload=alert(1)>")))).status, 400);
  assert.equal((await mine.call("POST", url, photo("portfolio", Buffer.concat([jpeg, Buffer.alloc(1_200_000)])))).status, 413);
  assert.equal((await mine.call("POST", url, photo("holiday"))).status, 400);
});

test("a book stops at 30 photos, even with uploads at once", async () => {
  const id = await add(mine, { name: "Full" });
  sql("INSERT INTO model_photos (id, org_id, model_id, book, position, created_at) SELECT ? || value, m.org_id, m.id, 'digitals', value, 0 FROM models m, (WITH RECURSIVE n(value) AS (SELECT 0 UNION ALL SELECT value + 1 FROM n WHERE value < 28) SELECT value FROM n) WHERE m.id = ?", randomUUID(), id);
  const answers = await Promise.all([1, 2, 3].map(() => mine.call("POST", mine.api(`models/${id}/photos`), photo("digitals"))));
  assert.deepEqual(answers.map((a) => a.status).sort(), [201, 409, 409]);
});

test("find by size, tag, skill and free dates", async () => {
  const org = await workspace();
  const [a, b, c] = [await add(org, { name: "Anna", tags: ["Curve"], skills: ["Ballet"], city: "Paris" }), await add(org, { name: "Bea", tags: ["curve"] }), await add(org, { name: "Cleo" })];
  const measure = async (id, takenOn, height) => ok(await org.call("PUT", org.api(`models/${id}/measurements`), { takenOn, height }));
  await measure(a, "2026-01-01", 170);
  await measure(a, "2026-02-01", 172);
  await measure(b, "2026-01-01", 180);
  assert.deepEqual(await names(org, "heightMin=171&heightMax=175"), ["Anna"]);
  assert.deepEqual(await names(org, "heightMax=171"), [], "only the newest set counts");
  assert.deepEqual(await names(org, "tag=CURVE"), ["Anna", "Bea"]);
  assert.deepEqual(await names(org, "tag=curve&skill=ballet"), ["Anna"]);
  assert.deepEqual(await names(org, "search=pari"), ["Anna"]);

  ok(await org.call("POST", org.api(`models/${a}/dates`), { kind: "unavailable", startsOn: later(10), endsOn: later(12), note: "Exams" }), 201);
  ok(await org.call("POST", org.api(`models/${c}/dates`), { kind: "travel", startsOn: later(10), endsOn: later(12), note: "Milan" }), 201);
  const [{ id: orgId }] = sql("SELECT id FROM orgs WHERE handle = ?", org.handle);
  const job = randomUUID();
  sql("INSERT INTO jobs (id, org_id, title, status, starts_on, created_at, updated_at) VALUES (?, ?, 'Shoot', 'option', ?, 0, 0)", job, orgId, later(12));
  sql("INSERT INTO job_models (job_id, model_id, org_id, fee) VALUES (?, ?, ?, 987654)", job, b, orgId);
  const free = (from, to) => names(org, `from=${later(from)}&to=${later(to)}`);
  assert.deepEqual(await free(12, 14), ["Bea", "Cleo"], "an option doesn't block");
  sql("UPDATE jobs SET status = 'confirmed' WHERE id = ?", job);
  assert.deepEqual(await free(12, 14), ["Cleo"]);
  assert.deepEqual(await free(13, 14), ["Anna", "Bea", "Cleo"]);
  assert.equal(ok(await org.call("GET", org.api(`models?from=${later(12)}`))).models[0].travel, "Milan");
  const profile = await org.call("GET", org.api(`models/${b}`));
  assert.equal(ok(profile).model.bookings[0].title, "Shoot");
  assert.ok(!JSON.stringify(profile.data).includes("987654"));
});

test("the roster has pages", async () => {
  const org = await workspace();
  sql("INSERT INTO models (id, org_id, name, created_at, updated_at) SELECT o.id || value, o.id, printf('Model %02d', value), 0, 0 FROM orgs o, (WITH RECURSIVE n(value) AS (SELECT 1 UNION ALL SELECT value + 1 FROM n WHERE value < 30) SELECT value FROM n) WHERE o.handle = ?", org.handle);
  const first = ok(await org.call("GET", org.api("models")));
  assert.deepEqual([first.total, first.pages, first.models.length], [30, 2, 24]);
  assert.equal((await names(org, "page=2")).at(-1), "Model 30");
  assert.match(ok(await org.call("GET", org.page("models?page=2"))), /Page (<!-- -->)?2/);
});

test("another workspace gets a 404 for everything", async () => {
  const id = await add(mine, { name: "Hidden", tags: ["Hidden tag"] });
  const url = `models/${id}`;
  const photoId = ok(await mine.call("POST", mine.api(`${url}/photos`), photo()), 201).id;
  const dateId = ok(await mine.call("POST", mine.api(`${url}/dates`), { kind: "travel", startsOn: later(1), endsOn: later(2), note: "Rome" }), 201).id;
  ok(await mine.call("PUT", mine.api(`${url}/measurements`), { takenOn: "2026-01-01", height: 170 }));
  const tries = [
    ["GET", url], ["PUT", url, { name: "Taken" }], ["PUT", `${url}/status`, { status: "archived" }],
    ["PUT", `${url}/measurements`, { takenOn: "2026-01-01", height: 99 }], ["DELETE", `${url}/measurements/2026-01-01`],
    ["POST", `${url}/dates`, { kind: "travel", startsOn: later(1), endsOn: later(2), note: "Rome" }], ["DELETE", `${url}/dates/${dateId}`],
    ["POST", `${url}/photos`, photo()], ["PUT", `${url}/photos`, { book: "portfolio", ids: [photoId] }],
    ["GET", `${url}/photos/${photoId}`], ["PUT", `${url}/photos/${photoId}`, { cover: true }], ["PUT", `${url}/photos/${photoId}`, { book: "digitals" }], ["DELETE", `${url}/photos/${photoId}`],
  ];
  // Through their own workspace with my ids, and through mine without belonging to it.
  for (const [method, path, body] of tries) for (const api of [other.api, mine.api]) assert.equal((await other.call(method, api(path), body)).status, 404, `${method} ${api(path)}`);
  for (const path of [url, `${url}/edit`, `${url}/card`]) assert.equal((await other.call("GET", other.page(path))).status, 404, path);
  // A second model of mine can't be used to reach the first one's records.
  const second = await add(mine, { name: "Second" });
  for (const path of [`dates/${dateId}`, `photos/${photoId}`]) assert.equal((await mine.call("DELETE", mine.api(`models/${second}/${path}`))).status, 404);
  const { model } = ok(await mine.call("GET", mine.api(url)));
  assert.deepEqual([model.name, model.status, model.measurements[0].height, model.dates.length, model.photos.length], ["Hidden", "active", 170, 1, 1]);
  assert.ok(!JSON.stringify(ok(await other.call("GET", other.api("models")))).includes("Hidden"));
});

test("pages open, and the comp card has no private details", async () => {
  const id = await add(mine, { name: "Card Person", email: "card@example.com", phone: "07999", bornOn: yearsAgo(16), notes: "Quiet" });
  ok(await mine.call("PUT", mine.api(`models/${id}/measurements`), { takenOn: "2026-01-01", height: 178, shoe: 40 }));
  for (const path of ["models", "models/new", `models/${id}`, `models/${id}/edit`]) ok(await mine.call("GET", mine.page(path)));
  const card = ok(await mine.call("GET", mine.page(`models/${id}/card`)));
  assert.match(card, /178 cm \/ 5 ft 10 in/);
  for (const secret of ["card@example.com", "07999", yearsAgo(16), "Quiet", "Under 18"]) assert.ok(!card.includes(secret), secret);
});
