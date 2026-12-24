import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "./clients-db.mjs";
import { workspace } from "./helper.mjs";
import { addPerson } from "./team-steps.mjs";

const send = async (me, path, body, status = 200, call = me.call) => {
  const answer = await call("POST", me.api(path), body);
  assert.equal(answer.status, status, JSON.stringify(answer.data).slice(0, 300));
  return answer.data;
};
const as = (preview) => preview.headings.map((heading) => heading.as);

test("a column with an unknown heading can be matched by hand", async () => {
  const me = await workspace();
  const file = "Who,E-post,Colour\nAcme,a@acme.test,red";
  await send(me, "clients/import", { file }, 400);
  const first = await send(me, "clients/import", { file, columns: [] });
  assert.deepEqual([first.missing, first.rows, as(first)], ["Name", [], ["", "", ""]], "it asks instead of refusing");
  assert.deepEqual(first.headings[0], { name: "Who", sample: "Acme", as: "" });
  const columns = ["name", "email", ""];
  const second = await send(me, "clients/import", { file, columns });
  assert.deepEqual([second.missing, second.rows[0].name, second.rows[0].email, second.ignored], [null, "Acme", "a@acme.test", ["Colour"]]);
  assert.deepEqual(await send(me, "clients/import", { file, columns, save: true }, 201), { added: 1, left: 0 });
  assert.equal(sql("SELECT email FROM clients WHERE org_id = (SELECT id FROM orgs WHERE handle = ?)", me.handle)[0].email, "a@acme.test");
  await send(me, "clients/import", { file, columns: ["", "", ""], save: true }, 400);
});

test("a matching that can't be right is refused", async () => {
  const me = await workspace();
  const file = "Name,Email\nAcme,a@acme.test";
  for (const columns of [["name"], ["name", "name"], ["name", "email", ""]]) await send(me, "clients/import", { file, columns }, 400);
  for (const odd of ["constructor", "__proto__", "org_id", 7, null, { a: 1 }]) assert.deepEqual(as(await send(me, "clients/import", { file, columns: ["name", odd] })), ["name", ""], "only columns on the list");
});

test("the first of two alike is used, and the other can be chosen", async () => {
  const me = await workspace();
  const file = "Name,Company\nJo,Acme";
  await send(me, "clients/import", { file }, 400);
  assert.deepEqual(as(await send(me, "clients/import", { file, columns: [] })), ["name", ""]);
  assert.equal((await send(me, "clients/import", { file, columns: ["", "name"] })).rows[0].name, "Acme");
});

test("models are matched the same way", async () => {
  const me = await workspace();
  const file = "Girl,Mail\nAda,ada@x.test";
  assert.equal((await send(me, "models/import", { file, columns: [] })).missing, "Name");
  assert.deepEqual(await send(me, "models/import", { file, columns: ["name", "email"], save: true }, 201), { added: 1, left: 0 });
});

test("billing can't be chosen without money, and nothing of it is saved", async () => {
  const me = await workspace();
  const booker = await addPerson(me, "booker");
  const file = "Name,Where,Address\nAcme,1 Road,2 Road";
  const preview = await send(me, "clients/import", { file, columns: ["name", "address", ""] }, 200, booker.call);
  assert.ok(!preview.choices.some(([key]) => ["address", "tax_number", "terms_days"].includes(key)));
  assert.equal(preview.noMoney, true);
  await send(me, "clients/import", { file, columns: ["name", "address", ""], save: true }, 201, booker.call);
  assert.equal(sql("SELECT count(*) AS n FROM client_billing WHERE org_id = (SELECT id FROM orgs WHERE handle = ?) AND address <> ''", me.handle)[0].n, 0);
  assert.ok((await send(me, "clients/import", { file, columns: [] })).choices.some(([key]) => key === "address"));
});
