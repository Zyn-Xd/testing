import assert from "node:assert/strict";
import { test } from "node:test";
import { addMember, addShared, openCasting, sql } from "./castings-data.mjs";
import { visitor, workspace } from "./helper.mjs";

const is = (answer, status) => assert.equal(answer.status, status, JSON.stringify(answer.data).slice(0, 300));
const pack = (models, part = {}) => ({ title: "Faces for spring", intro: "Our first ideas", client_id: null, casting_id: null, models: models.map((model_id) => ({ model_id, note: `Note ${models.indexOf(model_id)}` })), ...part });

async function shared(names = ["Ada", "Bea"]) {
  const me = await workspace();
  const models = names.map((name) => addShared("models", me.handle, name, `${name}@private.example`));
  const made = await me.call("POST", me.api("castings/packages"), pack(models));
  is(made, 201);
  const at = me.api(`castings/packages/${made.data.id}`);
  const link = async (name = "Client A", days = 7) => {
    const answer = await me.call("POST", `${at}/links`, { name, days });
    is(answer, 201);
    return answer.data.path;
  };
  return { me, models, id: made.data.id, at, link, get: async () => (await me.call("GET", at)).data };
}

test("a package keeps its order and notes", async () => {
  const { me, models, at, get } = await shared(["Ada", "Bea", "Cy"]);
  assert.deepEqual((await get()).items.map((i) => i.name), ["Ada", "Bea", "Cy"]);
  is(await me.call("PUT", at, pack([models[2], models[0]], { title: "Changed" })), 200);
  const now = await get();
  assert.deepEqual([now.pack.title, now.items.map((i) => [i.name, i.note])], ["Changed", [["Cy", "Note 0"], ["Ada", "Note 1"]]]);
  is(await me.call("PUT", at, pack([])), 400);
  is(await me.call("PUT", at, pack([models[0], models[0]])), 400);
  is(await me.call("DELETE", at), 200);
  is(await me.call("GET", at), 404);
});

test("a client answers without an account and staff see it", async () => {
  const { me, models, id, link, get } = await shared();
  const [path, second] = [await link(), await link("Client B")];
  const client = visitor();
  const page = await client("GET", path);
  is(page, 200);
  for (const text of ["Ada", "Bea", "Note 1", "Faces for spring", "noindex"]) assert.equal(page.data.includes(text), true, text);
  for (const text of ["private.example", "Client A", "active"]) assert.equal(page.data.includes(`${text}"`) || page.data.includes(`>${text}`), false, text);
  assert.equal(page.data.includes("@private"), false);
  const say = (body, to = path) => client("PUT", `/api${to}`, body);
  is(await say({ model_id: models[0], answer: "maybe", comment: "" }), 200);
  is(await say({ model_id: models[0], answer: "yes", comment: "Love her" }), 200);
  is(await say({ model_id: models[1], answer: null, comment: "Taller?" }), 200);
  is(await say({ model_id: models[0], answer: "no", comment: "" }, second), 200);
  is(await say({ model_id: models[0], answer: "perhaps", comment: "" }), 400);
  is(await say({ model_id: models[0], answer: "yes", comment: "x".repeat(1001) }), 400);
  is(await say({ model_id: "nope", answer: "yes", comment: "" }), 404);
  const { links, answers } = await get();
  const first = links.find((l) => l.name === "Client A");
  assert.deepEqual(answers.filter((a) => a.link_id === first.id).map((a) => [a.model_id, a.answer, a.comment]).sort(), [[models[0], "yes", "Love her"], [models[1], null, "Taller?"]].sort());
  assert.equal(answers.length, 3);
  assert.equal((await client("GET", path)).data.includes("Love her"), true);
  assert.equal((await client("GET", second)).data.includes("Love her"), false);
  const staff = await me.call("GET", me.page(`castings/packages/${id}`));
  assert.deepEqual([staff.status, staff.data.includes("Love her")], [200, true]);
});

test("opens are counted, and only the link's hash is kept", async () => {
  const { link, get } = await shared();
  const path = await link();
  await Promise.all([1, 2, 3].map(() => visitor()("GET", path)));
  const { links } = await get();
  assert.equal(links[0].opens, 3);
  assert.equal(JSON.stringify(links).includes(path.split("/").pop()), false);
  const row = sql("SELECT * FROM package_links WHERE id = ?", links[0].id)[0];
  assert.deepEqual([Object.keys(row).sort(), row.hash === path.split("/").pop()], [["cancelled_at", "created_at", "expires_at", "hash", "id", "name", "opens", "org_id", "package_id"], false]);
  // The only thing ever counted per visitor is answering, never opening.
  assert.deepEqual(sql("SELECT DISTINCT kind FROM hits WHERE kind LIKE 'casting%' AND kind <> 'castings-answer'"), []);
});

test("cancelled, ended and wrong links show nothing", async () => {
  const { me, models, at, link, get } = await shared();
  const [gone, ended] = [await link("Gone"), await link("Ended")];
  const { links } = await get();
  is(await me.call("DELETE", `${at}/links/${links.find((l) => l.name === "Gone").id}`), 200);
  sql("UPDATE package_links SET expires_at = ? WHERE id = ?", Date.now() - 1, links.find((l) => l.name === "Ended").id);
  for (const path of [gone, ended, `/s/castings/${"0".repeat(64)}`, "/s/castings/short"]) {
    const page = await visitor()("GET", path);
    is(page, 404);
    assert.equal(page.data.includes("Ada"), false);
    is(await visitor()("PUT", `/api${path}`, { model_id: models[0], answer: "yes", comment: "" }), 404);
  }
  const now = await get();
  assert.deepEqual([now.answers.length, now.links.map((l) => l.opens)], [0, [0, 0]]);
  is(await me.call("POST", `${at}/links`, { name: "Too long", days: 91 }), 400);
});

test("answers are limited", async () => {
  const { models, link } = await shared();
  const path = await link();
  const client = visitor();
  const say = () => client("PUT", `/api${path}`, { model_id: models[0], answer: "yes", comment: "" });
  is(await say(), 200);
  sql("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 300) INSERT INTO hits (kind, who, at) SELECT h.kind, h.who, h.at FROM n, (SELECT * FROM hits WHERE kind = 'castings-answer' ORDER BY rowid DESC LIMIT 1) h");
  const last = await say();
  sql("DELETE FROM hits WHERE kind = 'castings-answer' AND who IN (SELECT who FROM hits WHERE kind = 'castings-answer' GROUP BY who HAVING count(*) >= 300)");
  is(last, 429);
});

test("another workspace can't see or touch a package", async () => {
  const { me, models, id, at, link, get } = await shared();
  const other = await workspace();
  await link();
  const before = await get();
  const theirModel = addShared("models", other.handle, "Theirs");
  const theirClient = addShared("clients", other.handle, "Theirs");
  const theirCasting = await openCasting(other, []);
  for (const base of [at, other.api(`castings/packages/${id}`)]) {
    is(await other.call("GET", base), 404);
    is(await other.call("PUT", base, pack([theirModel])), 404);
    is(await other.call("DELETE", base), 404);
    is(await other.call("POST", `${base}/links`, { name: "x", days: 1 }), 404);
    is(await other.call("DELETE", `${base}/links/${before.links[0].id}`), 404);
  }
  for (const path of [`castings/packages/${id}`, `castings/packages/${id}/edit`, `castings/packages/new?casting=${theirCasting.id}x`]) is(await other.call("GET", other.page(path)), 404);
  is(await me.call("PUT", at, pack([models[0], theirModel])), 404);
  is(await me.call("PUT", at, pack(models, { client_id: theirClient })), 404);
  is(await me.call("PUT", at, pack(models, { casting_id: theirCasting.id })), 404);
  assert.deepEqual(await get(), before);
  addMember(me.handle, other.email, "viewer");
  is(await other.call("GET", at), 200);
  is(await other.call("POST", `${at}/links`, { name: "x", days: 1 }), 403);
});
