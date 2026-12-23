import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { sql } from "./clients-db.mjs";
import { workspace } from "./helper.mjs";

const blank = { type: "brand", email: "", website: "", phone: "", source: "", notes: "", tags: "" };
const send = async (me, method, path, body, status = 200) => {
  const answer = await me.call(method, me.api(path), body);
  assert.equal(answer.status, status, JSON.stringify(answer.data).slice(0, 300));
  return answer.data;
};
const add = async (me, part) => (await send(me, "POST", "clients", { ...blank, ...part }, 201)).id;
const count = (table, clientId) => sql(`SELECT count(*) AS n FROM ${table} WHERE client_id = ?`, clientId)[0].n;

test("duplicates are found and merged with everything they own", async () => {
  const me = await workspace();
  const orgId = sql("SELECT id FROM orgs WHERE handle = ?", me.handle)[0].id;
  const keep = await add(me, { name: "Vogue", email: "a@vogue.test", tags: "print, big" });
  const from = await add(me, { name: "Vogue Ltd", email: "b@vogue.test", phone: "020 7946 0001", notes: "Ask for Jo", tags: "PRINT, paid late" });
  for (const id of [keep, from]) {
    await send(me, "POST", `clients/${id}/contacts`, { name: "Main" }, 201);
    await send(me, "POST", `clients/${id}/log`, { kind: "call", day: "2026-01-01", summary: "Hello" }, 201);
    await send(me, "POST", `clients/${id}/tasks`, { title: "Ring", due_on: "2026-01-01" }, 201);
    sql("INSERT INTO jobs (id, org_id, client_id, title, created_at, updated_at) VALUES (?, ?, ?, 'Job', 1, 1)", randomUUID(), orgId, id);
  }
  for (const state of ["draft", "issued"]) {
    const id = randomUUID();
    sql("INSERT INTO money_documents (id, org_id, kind, currency, client_id, bill_name, net, total, created_at, updated_at) VALUES (?, ?, 'invoice', 'GBP', ?, 'Vogue Ltd', 5000, 5000, 1, 1)", id, orgId, from);
    sql("INSERT INTO money_lines (id, org_id, document_id, position, description, quantity, unit_price, tax_rate, net, tax) VALUES (?, ?, ?, 0, 'Work', 100, 5000, 0, 5000, 0)", randomUUID(), orgId, id);
    if (state === "issued") sql("UPDATE money_documents SET state = 'issued', number = 1, issued_on = '2026-01-05', due_on = '2026-02-05', version = 2 WHERE id = ?", id);
  }
  sql("INSERT INTO money_expenses (id, org_id, spent_on, category, description, amount, client_id, created_at, updated_at) VALUES (?, ?, '2026-01-01', 'Travel', 'Taxi', 100, ?, 1, 1)", randomUUID(), orgId, from);
  sql("INSERT INTO contract_documents (id, org_id, title, body, revision, client_id, created_at, updated_at) VALUES (?, ?, 'Terms', 'x', 'r', ?, 1, 1)", randomUUID(), orgId, from);
  await send(me, "PUT", `clients/${keep}/billing`, { address: "Kept address" });
  await send(me, "PUT", `clients/${from}/billing`, { address: "Old address", terms_days: 30 });
  const found = (await me.call("GET", me.page("clients/duplicates"))).data;
  assert.ok(found.includes("Same name") && found.includes(`clients/${keep}/merge?from=${from}`));

  await send(me, "POST", `clients/${keep}/merge`, { from: keep }, 400);
  await send(me, "POST", `clients/${keep}/merge`, { from });
  for (const table of ["client_contacts", "client_log", "client_tasks", "jobs"]) assert.deepEqual([count(table, keep), count(table, from)], [2, 0], table);
  for (const table of ["money_expenses", "contract_documents"]) assert.deepEqual([count(table, keep), count(table, from)], [1, 0], table);
  assert.deepEqual(sql("SELECT state, client_id = ? AS kept FROM money_documents WHERE org_id = ? ORDER BY state", keep, orgId).map((d) => [d.state, d.kept]), [["draft", 1], ["issued", 0]], "an issued invoice never changes");
  const report = (await me.call("GET", me.page("reports?year=2026"))).data;
  assert.ok(report.includes("Vogue") && !report.includes("Vogue Ltd"), "but reports count it for the kept client");
  assert.equal(sql("SELECT count(*) AS n FROM client_contacts WHERE client_id = ? AND main = 1", keep)[0].n, 1);
  assert.deepEqual(sql("SELECT tag FROM client_tags WHERE client_id = ? ORDER BY tag", keep).map((row) => row.tag), ["big", "paid late", "print"]);
  const [client] = sql("SELECT c.email, d.phone, d.notes, b.address, b.terms_days FROM clients c JOIN client_details d ON d.client_id = c.id JOIN client_billing b ON b.client_id = c.id WHERE c.id = ?", keep);
  assert.deepEqual({ ...client }, { email: "a@vogue.test", phone: "020 7946 0001", notes: "Ask for Jo", address: "Kept address", terms_days: 30 });

  // The merged client leads to the kept one and can't be used again.
  const moved = await me.call("GET", me.page(`clients/${from}`));
  assert.ok(moved.status === 307 || moved.data.includes?.(keep), String(moved.status));
  assert.ok(!(await me.call("GET", me.page("clients?status=all"))).data.includes(`clients/${from}`));
  await send(me, "PUT", `clients/${from}/status`, { status: "active" }, 409);
  await send(me, "POST", `clients/${from}/log`, { kind: "call", day: "2026-01-01", summary: "x" }, 409);
  await send(me, "POST", `clients/${keep}/merge`, { from }, 409);
  assert.ok((await me.call("GET", me.page(`clients/${keep}`))).data.includes("b@vogue.test"));

  // Merging the kept one onwards keeps the trail.
  const last = await add(me, { name: "Last" });
  await send(me, "POST", `clients/${last}/merge`, { from: keep });
  assert.equal(sql("SELECT into_id FROM client_merges WHERE from_id = ?", from)[0].into_id, last);
});

test("two merges at once can't both win", async () => {
  const me = await workspace();
  const [a, b] = [await add(me, { name: "A" }), await add(me, { name: "B" })];
  const answers = await Promise.all([[a, b], [b, a], [a, b], [b, a]].map(([keep, from]) => me.call("POST", me.api(`clients/${keep}/merge`), { from })));
  assert.deepEqual(answers.map((answer) => answer.status).sort(), [200, 409, 409, 409]);
  assert.equal(sql("SELECT count(*) AS n FROM clients WHERE id IN (?, ?) AND status = 'active'", a, b)[0].n, 1);
});

test("import shows a preview, then adds the good rows once", async () => {
  const me = await workspace();
  await add(me, { name: "Already Here", email: "here@x.test" });
  const file = ["Company,Type,Email,Website,Tags,Main contact,Payment terms (days),Colour,constructor", '"New, Client",Production company,new@x.test,new.test,"a, b",Sam,30,red,', "Bad,Spaceship,nope,,,,400,,", "Other,,HERE@x.test,,,,,,", "new client,,,https://www.new.test/about,,,,,", "Plain,,,,,,,,"].join("\n");
  const preview = await send(me, "POST", "clients/import", { file });
  assert.deepEqual(preview.rows.map((row) => [row.line, row.problems.length, Boolean(row.like)]), [[2, 0, false], [3, 3, false], [4, 0, true], [5, 0, true], [6, 0, false]]);
  assert.deepEqual(preview.ignored, ["Colour", "constructor"]);
  const total = () => sql("SELECT count(*) AS n FROM clients c JOIN orgs o ON o.id = c.org_id WHERE o.handle = ?", me.handle)[0].n;
  assert.equal(total(), 1, "the preview saves nothing");
  assert.deepEqual(await send(me, "POST", "clients/import", { file, save: true }, 201), { added: 2, left: 3 });
  await send(me, "POST", "clients/import", { file, save: true }, 400);
  assert.equal(total(), 3);
  const [made] = sql("SELECT d.type, d.website, p.name, p.main, b.terms_days, (SELECT count(*) FROM client_tags t WHERE t.client_id = c.id) AS tags FROM clients c JOIN client_details d ON d.client_id = c.id JOIN client_contacts p ON p.client_id = c.id JOIN client_billing b ON b.client_id = c.id WHERE c.email = 'new@x.test' AND c.org_id = (SELECT id FROM orgs WHERE handle = ?)", me.handle);
  assert.deepEqual({ ...made }, { type: "production", website: "https://new.test", name: "Sam", main: 1, terms_days: 30, tags: 2 });
  assert.equal((await send(me, "POST", "clients/import", { file, save: true, likely: true }, 201)).added, 4);
  for (const bad of ["", "Email\na@b.test", "Name", "Name,Company\nA,B", 'Name\n"A', `Name\n${"A\n".repeat(1001)}`]) await send(me, "POST", "clients/import", { file: bad }, 400);
});

test("export is safe in a spreadsheet and can be imported again", async () => {
  const [me, other] = await Promise.all([workspace(), workspace()]);
  await add(me, { name: '=HYPERLINK("http://evil.test")', phone: "+44 20 7946 0002", notes: "One\nTwo", tags: "a, b", website: "safe.test" });
  const archived = await add(me, { name: "Old one" });
  await send(me, "PUT", `clients/${archived}/status`, { status: "archived" });
  const file = await send(me, "GET", "clients/export");
  assert.ok(file.includes(`"'=HYPERLINK(""http://evil.test"")"`) && file.includes("'+44 20"));
  assert.deepEqual(await send(other, "POST", "clients/import", { file, save: true }, 201), { added: 2, left: 0 });
  assert.equal(await send(other, "GET", "clients/export"), file);
});

test("a thousand rows at once", async () => {
  const me = await workspace();
  const file = `Name,Email,Notes\n${Array.from({ length: 1000 }, (_, i) => `Client ${i},c${i}@many.test,${"n".repeat(300)}`).join("\n")}`;
  assert.equal((await send(me, "POST", "clients/import", { file, save: true }, 201)).added, 1000);
  const second = (await me.call("GET", me.page("clients?page=2"))).data;
  assert.match(second.replaceAll("<!-- -->", ""), /Page 2 of 34/);
});

test("a search can be exported on its own", async () => {
  const me = await workspace();
  for (const [name, type] of [["Acme", "brand"], ["Vogue", "magazine"], ["Acorn", "brand"]]) await send(me, "POST", "clients", { name, type }, 201);
  const names = async (query) => (await send(me, "GET", `clients/export?${query}`)).trim().split("\r\n").slice(1).map((line) => line.split(",")[0]).sort().join();
  assert.deepEqual([await names(""), await names("q=ac&type=&status=&tag="), await names("type=magazine"), await names("status=archived"), await names("type=nothing")], ["Acme,Acorn,Vogue", "Acme,Acorn", "Vogue", "", "Acme,Acorn,Vogue"]);
});
