import assert from "node:assert/strict";
import { test } from "node:test";
import { expect } from "./bookings-helper.mjs";
import { account } from "./me-helper.mjs";
import { day, moneyWorkspace, sql } from "./money-seed.mjs";

/** A workspace where Ada is owed 800, Bea 100.01 and Cleo nothing. */
async function owing() {
  const me = await moneyWorkspace();
  const add = (name) => sql("INSERT INTO models (id, org_id, name, created_at, updated_at) VALUES (lower(hex(randomblob(16))), ?, ?, 0, 0) RETURNING id", me.ids.org, name)[0].id;
  const [ada, bea, cleo] = ["Ada", "Bea", "Cleo"].map(add);
  const invoice = await me.issued("invoice", { lines: [me.line({ unit_price: 100_000, model_id: ada, commission: 2000 }), me.line({ unit_price: 10_001, model_id: bea })] });
  const ask = async (status, method, path, body) => expect(status, me.call, method, me.api(`money/${path}`), body);
  const run = (lines, more = {}) => ({ reference: "Pay test", lines: lines.map(([model_id, amount]) => ({ model_id, amount })), ...more });
  const row = (id) => sql("SELECT * FROM pay_runs WHERE id = ?", id)[0];
  const payouts = () => sql("SELECT model_id, amount, paid_on, note FROM money_payouts WHERE org_id = ? ORDER BY amount", me.ids.org);
  const page = (path) => expect(200, me.call, "GET", me.page(`money/${path}`));
  return { ...me, ada, bea, cleo, invoice, ask, run, row, payouts, see: page };
}

test("a run is saved, checked, paid once and can be undone", async () => {
  const me = await owing();
  const { ada, bea, cleo, ask, run } = me;
  const start = await me.see("runs/new");
  assert.ok(start.includes("Ada") && start.includes("Bea") && !start.includes("Cleo") && start.includes("£800.00") && start.includes("No bank details yet"));
  assert.ok((await me.see("runs")).includes("None yet"));

  for (const bad of [run([]), run([[ada, 0]]), run([[ada, 1.5]]), run([[ada, 1], [ada, 1]]), run([[ada, 1]], { reference: "" }), run([[ada, 1]], { reference: "x".repeat(19) }), {}]) await ask(400, "POST", "runs", bad);
  const over = await ask(409, "POST", "runs", run([[ada, 80_001]]));
  assert.match(over.error, /Ada is owed £800\.00/);
  await ask(409, "POST", "runs", run([[cleo, 1]]));
  await ask(404, "POST", "runs", run([["nobody", 1]]));

  const { id } = await ask(201, "POST", "runs", run([[ada, 50_000]]));
  await ask(200, "PUT", `runs/${id}`, run([[ada, 80_000], [bea, 10_001]], { version: 1 }));
  await ask(409, "PUT", `runs/${id}`, run([[ada, 1]], { version: 1 }));
  let page = await me.see(`runs/${id}`);
  assert.ok(page.includes("£900.01") && page.includes("has no bank details") && page.includes("clients have paid for £0.00"));
  assert.ok((await me.see("runs/new")).includes("Already on another draft run"));
  assert.ok((await me.see(`runs/${id}/edit`)).includes("100.01"));

  await ask(400, "POST", `runs/${id}/pay`, { version: 2, paid_on: day(3) });
  await ask(400, "POST", `runs/${id}/pay`, { version: 2 });
  await ask(409, "POST", `runs/${id}/pay`, { version: 1, paid_on: day() });
  assert.equal(me.payouts().length, 0);
  // Ten presses at the same moment pay everyone once.
  const presses = await Promise.all(Array.from({ length: 10 }, () => me.send("POST", `runs/${id}/pay`, { version: 2, paid_on: day() })));
  assert.deepEqual(presses.map((answer) => answer.status).sort(), [200, ...Array(9).fill(409)]);
  assert.deepEqual(me.payouts().map((p) => ({ ...p })), [{ model_id: bea, amount: 10_001, paid_on: day(), note: "Pay test" }, { model_id: ada, amount: 80_000, paid_on: day(), note: "Pay test" }]);
  page = await me.see(`runs/${id}`);
  assert.ok(page.includes("Marked by mistake?") && !page.includes("Mark as paid<"));
  assert.ok((await me.see("runs/new")).includes("Nobody is owed anything"));
  for (const [method, path, body] of [["PUT", `runs/${id}`, run([[ada, 1]], { version: 3 })], ["DELETE", `runs/${id}`], ["POST", `runs/${id}/pay`, { version: 3, paid_on: day() }]]) await ask(409, method, path, body);

  const undo = await Promise.all([1, 2, 3].map(() => me.send("POST", `runs/${id}/undo`, { version: 3 })));
  assert.deepEqual(undo.map((answer) => answer.status).sort(), [200, 409, 409]);
  assert.equal(me.payouts().length, 0);
  await ask(200, "POST", `runs/${id}/pay`, { version: 4, paid_on: day() });
  assert.equal(me.payouts().length, 2);
});

test("one payment that can't be made stops the whole run", async () => {
  const me = await owing();
  const { ada, bea, ask, run } = me;
  const { id } = await ask(201, "POST", "runs", run([[ada, 80_000], [bea, 10_001]]));
  await ask(201, "POST", "charges", { model_id: bea, kind: "advance", what: "Rent", amount: 1, charged_on: day() });
  const page = await me.see(`runs/${id}`);
  assert.ok(page.includes("is owed £100.00 now") && !page.includes("Day it was paid"));
  const refused = await ask(409, "POST", `runs/${id}/pay`, { version: 1, paid_on: day() });
  assert.match(refused.error, /to Bea\. Change/);
  assert.equal(me.payouts().length, 0);
  assert.ok((await me.see(`runs/${id}/edit`)).includes('value="100.00"'), "starts with what is owed now");

  // A run and a payment by hand at the same moment: whichever comes second is refused, and nobody is paid twice.
  await ask(200, "PUT", `runs/${id}`, run([[ada, 80_000], [bea, 10_000]], { version: 1 }));
  const both = await Promise.all([me.send("POST", `runs/${id}/pay`, { version: 2, paid_on: day() }), me.send("POST", "payouts", { model_id: ada, amount: 80_000, paid_on: day() })]);
  assert.equal(both.filter((answer) => answer.status < 300).length, 1, JSON.stringify(both.map((answer) => answer.data)));
  assert.equal(me.payouts().filter((p) => p.model_id === ada).length, 1);
  assert.equal(me.row(id).state === "paid" ? 2 : 1, me.payouts().length);
});

test("two runs with the same person can't both be paid", async () => {
  const me = await owing();
  const ids = [];
  for (let i = 0; i < 2; i++) ids.push((await me.ask(201, "POST", "runs", me.run([[me.ada, 50_000]]))).id);
  const answers = await Promise.all(ids.map((id) => me.send("POST", `runs/${id}/pay`, { version: 1, paid_on: day() })));
  assert.deepEqual(answers.map((answer) => answer.status).sort(), [200, 409]);
  assert.equal(me.payouts().length, 1);
});

test("the bank's spreadsheet has the full details, and taking it is written down", async () => {
  const [me, other] = [await owing(), await moneyWorkspace()];
  const { ada, bea, ask, run } = me;
  await ask(200, "POST", `bank/${ada}`, { holder: "=Ada L", sort_code: "010203", account_number: "00000012" });
  const { id } = await ask(201, "POST", "runs", run([[ada, 5], [bea, 10_001]]));
  const page = await me.see(`runs/${id}`);
  assert.ok(page.includes("Account ending 0012") && !page.includes("00000012") && page.includes("1 model has no bank details") && page.includes("in the last 30 days"));
  const csv = await expect(200, me.call, "GET", me.api(`money/runs/${id}/export`));
  assert.equal(csv, "Model,Account name,Sort code,Account number,IBAN,BIC,Amount,Currency,Reference\r\nAda,'=Ada L,010203,00000012,,,0.05,GBP,Pay test\r\nBea,,,,,,100.01,GBP,Pay test\r\n");
  assert.equal(sql("SELECT count(*) AS n FROM activity WHERE subject_id = ? AND action LIKE 'downloaded the bank%'", id)[0].n, 1);
  // Details changed after the run was saved stand out.
  sql("UPDATE pay_details SET changed_at = changed_at + 60000, changed_by = 'model' WHERE model_id = ?", ada);
  assert.ok((await me.see(`runs/${id}`)).includes("changed after you saved this run"));
  for (const [method, path, body] of [["GET", `runs/${id}/export`], ["PUT", `runs/${id}`, run([[ada, 5]], { version: 1 })], ["DELETE", `runs/${id}`], ["POST", `runs/${id}/pay`, { version: 1, paid_on: day() }], ["POST", "runs", run([[ada, 5]])]]) {
    assert.equal((await other.send(method, path, body)).status, 404, `${method} ${path}`);
  }
  assert.equal((await other.call("GET", other.page(`money/runs/${id}`))).status, 404);
  await ask(200, "DELETE", `runs/${id}`);
  await ask(404, "DELETE", `runs/${id}`);
});

test("a payment deleted on its own shows on the run, news is taken back, and an erased model stays on record", async () => {
  const me = await owing();
  const { ada, bea, ask, run } = me;
  await expect(200, me.call, "PUT", me.api("models/access"), { pay: "on" });
  const mine = await account(me, ada);
  const { id } = await ask(201, "POST", "runs", run([[ada, 80_000], [bea, 10_001]]));
  await ask(200, "POST", `runs/${id}/pay`, { version: 1, paid_on: day() });
  assert.ok((await mine.page()).includes("A payment to you was recorded: £800.00"));
  assert.ok((await mine.page("pay")).includes("Pay test"));
  await ask(200, "POST", `runs/${id}/undo`, { version: 2 });
  assert.ok(!(await mine.page()).includes("A payment to you"));
  await ask(200, "POST", `runs/${id}/pay`, { version: 3, paid_on: day() });
  const [line] = sql("SELECT payout_id FROM pay_run_lines WHERE run_id = ? AND model_id = ?", id, bea);
  await ask(200, "DELETE", `payouts/${line.payout_id}`);
  assert.ok((await me.see(`runs/${id}`)).includes("Deleted since"));

  const { id: draft } = await ask(201, "POST", "runs", run([[bea, 1]]));
  sql("UPDATE models SET status = 'archived' WHERE id = ?", ada);
  await expect(200, me.call, "POST", me.api("erase"), { kind: "models", id: ada, password: "a long test password" });
  const after = await ask(409, "POST", `runs/${id}/undo`, { version: 4 });
  assert.match(after.error, /erased/);
  assert.equal(me.payouts().length, 1, "the record of paying them stays");
  assert.ok((await me.see(`runs/${id}`)).includes("Ada"));
  // The database takes someone off drafts by itself, for whatever deletes them.
  await ask(201, "POST", "payouts", { model_id: bea, amount: 10_001, paid_on: day() });
  sql("DELETE FROM models WHERE id = ?", bea);
  assert.equal(sql("SELECT count(*) AS n FROM pay_run_lines WHERE run_id = ?", draft)[0].n, 0);
  assert.ok((await me.see(`runs/${draft}`)).includes("Nobody is left on this run"));
});

test("the database itself keeps a paid run as it was, and a deleted workspace takes it along", async () => {
  const me = await owing();
  const { id } = await me.ask(201, "POST", "runs", me.run([[me.ada, 80_000]]));
  assert.throws(() => sql("UPDATE pay_runs SET state = 'paid', paid_on = '2026-01-01' WHERE id = ?", id), /payrun:unpaid/, "without its payments");
  await me.ask(200, "POST", `runs/${id}/pay`, { version: 1, paid_on: day() });
  for (const change of ["UPDATE pay_run_lines SET amount = 1 WHERE run_id = ?", "DELETE FROM pay_run_lines WHERE run_id = ?", "DELETE FROM pay_runs WHERE id = ?", "UPDATE pay_runs SET reference = 'x' WHERE id = ?"]) assert.throws(() => sql(change, id), /payrun:locked/, change);
  assert.throws(() => sql("INSERT INTO pay_run_lines (id, org_id, run_id, model_name, amount) VALUES ('x', ?, ?, 'X', 1)", me.ids.org, id), /payrun:locked/);
  sql("DELETE FROM orgs WHERE id = ?", me.ids.org);
  assert.equal(sql("SELECT (SELECT count(*) FROM pay_runs WHERE org_id = ?1) + (SELECT count(*) FROM pay_run_lines WHERE org_id = ?1) + (SELECT count(*) FROM money_payouts WHERE org_id = ?1) AS n", me.ids.org)[0].n, 0);
});

test("only people who see money can open any of it", async () => {
  const me = await owing();
  const { id } = await me.ask(201, "POST", "runs", me.run([[me.ada, 5]]));
  const email = `booker-${me.handle}@example.com`;
  const { visitor } = await import("./helper.mjs");
  const { path } = await expect(201, me.call, "POST", me.api("team/invites"), { email, role: "booker", days: 1 });
  const booker = visitor();
  await expect(201, booker, "POST", `/api${path}/join`, { name: "B", email, password: "a long test password" });
  for (const page of ["runs", "runs/new", `runs/${id}`, `runs/${id}/edit`]) assert.equal((await booker("GET", me.page(`money/${page}`))).status, 404, page);
  for (const [method, path] of [["GET", `runs/${id}/export`], ["POST", `runs/${id}/pay`], ["POST", `runs/${id}/undo`], ["PUT", `runs/${id}`], ["DELETE", `runs/${id}`], ["POST", "runs"]]) assert.equal((await booker(method, me.api(`money/${path}`), method === "GET" ? undefined : {})).status, 403, path);
});
