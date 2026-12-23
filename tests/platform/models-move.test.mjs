import assert from "node:assert/strict";
import { test } from "node:test";
import { agency } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";

const load = (me, file, more = {}, status = 200, call) => me.send(status, "POST", "models/import", { file, ...more }, call);

test("a spreadsheet of models is checked first, then added", async () => {
  const me = await agency();
  await me.model("Ada Stone");
  const file = [
    "Full name;City;DOB;Height;Bust;Shoe;Hair;Tags;Favourite film",
    "Bea Long;Leeds;30/04/2001;178,5;86 cm;39;Brown;runway, new, Runway;Up",
    "ada stone;;;;;;;;",
    "Cy Wrong;;31/02/2001;;;;;;",
    "Dee Tall;;;17;;;;;",
    ";York;;;;;;;",
    "Eve Bare;;;;;;;;",
  ].join("\r\n");
  const { rows, ignored } = await load(me, file);
  assert.deepEqual(ignored, ["Favourite film"]);
  assert.deepEqual(rows.map((row) => [row.name, row.problems.length, row.like]), [["Bea Long", 0, null], ["ada stone", 0, "Same name as Ada Stone"], ["Cy Wrong", 1, null], ["Dee Tall", 1, null], ["", 1, null], ["Eve Bare", 0, null]]);
  assert.match(rows[3].problems[0], /Height should be from/);
  assert.equal(sql("SELECT count(*) AS n FROM models m JOIN orgs o ON o.id = m.org_id WHERE o.handle = ?", me.handle)[0].n, 1, "looking saves nothing");
  assert.deepEqual(await load(me, file, { save: true }, 201), { added: 2, left: 4 });
  const [bea] = sql("SELECT m.id, d.city, d.born_on, s.height, s.chest, s.shoe, s.hair FROM models m JOIN model_details d ON d.model_id = m.id JOIN model_measurements s ON s.model_id = m.id WHERE m.name = 'Bea Long' AND m.org_id = (SELECT id FROM orgs WHERE handle = ?)", me.handle);
  assert.deepEqual([bea.city, bea.born_on, bea.height, bea.chest, bea.shoe, bea.hair], ["Leeds", "2001-04-30", 178.5, 86, 39, "Brown"]);
  assert.deepEqual(sql("SELECT label FROM model_labels WHERE model_id = ? ORDER BY label", bea.id).map((l) => l.label), ["new", "runway"]);
});

test("an exported file goes back in as it was", async () => {
  const [me, other] = [await agency(), await agency()];
  await load(me, 'Name,Status,Email,Notes,Waist,Measured on\r\n=Bea,Paused,bea@example.com,"Two\nlines, and ""quotes""",61.5,2026-01-02', { save: true }, 201);
  const file = await me.send(200, "GET", "models/export");
  assert.ok(file.includes("'=Bea"), "a name can't run as a formula");
  assert.deepEqual(await load(other, file, { save: true }, 201), { added: 1, left: 0 });
  const strip = (text) => text.replace(/^\ufeff/, "");
  assert.equal(strip(await other.send(200, "GET", "models/export")), strip(file));
});

test("only people who can change records move models in or out", async () => {
  const me = await agency();
  const viewer = await me.person("viewer");
  await load(me, "Name\r\nA", {}, 403, viewer);
  await me.send(403, "GET", "models/export", undefined, viewer);
  assert.equal((await visitor()("GET", me.api("models/export"))).status, 401);
  for (const bad of ["", "City\r\nLeeds", "Name", "Name,Model\r\nA,B", 'Name\r\n"open']) await load(me, bad, {}, 400);
});

test("models beside each other", async () => {
  const [me, other] = [await agency(), await agency()];
  const [ada, bea, far] = [await me.model("Ada"), await me.model("Bea"), await other.model("Stranger")];
  await me.send(200, "PUT", `models/${ada}/measurements`, { takenOn: "2026-01-02", height: 178, hair: "Black" });
  const page = (await me.call("GET", me.page(`models/compare?m=${ada}&m=${bea}&m=${far}&m=${ada}`))).data;
  for (const text of ["178 cm", "Black", "Bookings with you"]) assert.ok(page.includes(text), text);
  assert.ok(!page.includes("Stranger") && !page.includes("Waist"));
  assert.match((await me.call("GET", me.page("models/compare"))).data, /Choose two or more models/);
});

test("a search can be exported on its own", async () => {
  const me = await agency();
  await me.send(201, "POST", "models", { name: "Ada", city: "Leeds" });
  const bea = (await me.send(201, "POST", "models", { name: "Bea", city: "York" })).id;
  const names = async (query) => (await me.send(200, "GET", `models/export?${query}`)).trim().split("\r\n").slice(1).map((line) => line.split(",")[0]);
  assert.deepEqual([await names("search=leeds"), await names("search=nobody"), await names("")], [["Ada"], [], ["Ada", "Bea"]]);
  await me.send(200, "PUT", `models/${bea}/status`, { status: "archived" });
  assert.deepEqual([await names("status=archived"), await names("")], [["Bea"], ["Ada", "Bea"]], "a whole export still has everyone");
  await me.send(400, "GET", "models/export?status=other");
  assert.match((await me.call("GET", `${me.page("models")}?search=ada`)).data, /models\/export\?search=ada/);
});
