// The rules, and the public details other modules use, run on an empty database in memory.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { adultIfBornBy, changeText, move, splitList } from "../../lib/platform/models/rules.ts";

const db = new DatabaseSync(":memory:");
const prepare = (sql, values = []) => ({ bind: (...bound) => prepare(sql, bound), all: async () => ({ results: db.prepare(sql).all(...values).map((row) => ({ ...row })) }) });
globalThis.testEnv = { DB: { prepare } };
// Stands in for what the site's build does: finds .ts files and gives the code its database.
registerHooks({
  resolve(name, context, next) {
    if (name === "cloudflare:workers") return { url: "data:text/javascript,export const env = globalThis.testEnv", shortCircuit: true };
    if (name.startsWith(".") && !/\.\w+$/.test(name)) {
      const file = new URL(`${name}.ts`, context.parentURL);
      if (existsSync(file)) return next(file.href, context);
    }
    return next(name, context);
  },
});
const { publicModels } = await import("../../lib/platform/models/public.ts");

test("under 18 until the birthday", () => {
  const minor = (bornOn, today) => bornOn > adultIfBornBy(today);
  assert.deepEqual([minor("2008-12-23", "2026-12-22"), minor("2008-12-22", "2026-12-22"), minor("2008-02-29", "2026-02-28"), minor("2008-02-29", "2026-03-01")], [true, false, true, false]);
});
test("small rules", () => {
  assert.deepEqual([changeText(63, 61.5), changeText(60, 62), changeText(60, 60), changeText(60, null), changeText(60, undefined)], ["+1.5", "−2", "", "", ""]);
  assert.deepEqual([move(["a", "b", "c"], 0, 1), move(["a", "b"], 1, 1), move(["a", "b"], 0, -1)], [["b", "a", "c"], ["a", "b"], ["a", "b"]]);
  assert.deepEqual(splitList(" Curve, , curve,New face "), ["Curve", "New face"]);
});

test("public details hold nothing private and stay in the workspace", async () => {
  for (const name of ["0003_platform", "0010_models", "0120_card_photos"]) db.exec(readFileSync(new URL(`../../migrations/${name}.sql`, import.meta.url), "utf8"));
  db.exec(`INSERT INTO orgs (id, handle, name, kind, created_at) VALUES ('a', 'aaa', 'A', 'agency', 0), ('b', 'bbb', 'B', 'agency', 0);
    INSERT INTO models (id, org_id, name, email, status, created_at, updated_at) VALUES ('m1', 'a', 'One', 'one@example.com', 'active', 0, 0), ('m2', 'a', 'Two', '', 'paused', 0, 0), ('m3', 'a', 'Three', '', 'archived', 0, 0), ('m4', 'b', 'Four', '', 'active', 0, 0);
    INSERT INTO model_photos (id, org_id, model_id, book, position, created_at) VALUES ('p1', 'a', 'm1', 'digitals', 0, 0), ('p2', 'a', 'm1', 'portfolio', 1, 0), ('p3', 'a', 'm1', 'portfolio', 0, 0);
    INSERT INTO model_details (model_id, org_id, phone, born_on, notes) VALUES ('m1', 'a', '07', '1990-01-01', 'Note');
    INSERT INTO model_measurements (model_id, org_id, taken_on, height, hair) VALUES ('m1', 'a', '2026-01-01', 170, 'Red'), ('m1', 'a', '2026-02-01', 171, 'Brown');`);
  const sizes = { height: 171, chest: null, waist: null, hips: null, inseam: null, shoe: null, hair: "Brown", eyes: "" };
  assert.deepEqual(await publicModels("a", ["m2", "m4", "m1", "m3", "m1", "nope"]), [{ id: "m2", name: "Two", minor: false, photos: [], measurements: null }, { id: "m1", name: "One", minor: false, photos: [{ id: "p3", book: "portfolio", onCard: 0 }, { id: "p2", book: "portfolio", onCard: 0 }, { id: "p1", book: "digitals", onCard: 0 }], measurements: sizes }]);
  db.exec("UPDATE model_details SET cover_id = 'p1'");
  assert.deepEqual((await publicModels("a", ["m1"]))[0].photos.map((p) => p.id), ["p1", "p3", "p2"], "the cover comes first");
  db.exec(`UPDATE model_details SET born_on = '${new Date().getUTCFullYear() - 16}-01-01'`);
  assert.deepEqual(await publicModels("a", ["m1"]), [{ id: "m1", name: "One", minor: true, photos: [{ id: "p3", book: "portfolio", onCard: 0 }, { id: "p2", book: "portfolio", onCard: 0 }], measurements: null }], "no digitals or measurements under 18");
  assert.deepEqual(await publicModels("b", ["m1"]), []);
});
