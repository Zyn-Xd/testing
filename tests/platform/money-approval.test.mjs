import assert from "node:assert/strict";
import { test } from "node:test";
import { expect } from "./bookings-helper.mjs";
import { visitor } from "./helper.mjs";
import { day, moneyWorkspace, sql } from "./money-seed.mjs";

/** A workspace that owes one model 1,000, with an owner and, when asked, a manager. */
async function start(second = true) {
  const me = await moneyWorkspace();
  await me.issued("invoice", { lines: [me.line({ unit_price: 100_000, model_id: me.ids.model })] });
  const person = async (role) => {
    const email = `${role}-${me.handle}@example.com`;
    const { path } = await expect(201, me.call, "POST", me.api("team/invites"), { email, role, days: 1 });
    const call = visitor();
    await expect(201, call, "POST", `/api${path}/join`, { name: `The ${role}`, email, password: "a long test password" });
    return call;
  };
  const ask = (status, method, path, body, call = me.call) => expect(status, call, method, me.api(`money/runs${path}`), body);
  const see = (path, call = me.call) => expect(200, call, "GET", me.page(path));
  const run = (amount, more = {}) => ({ reference: "Pay test", lines: [{ model_id: me.ids.model, amount }], ...more });
  const bank = (number) => expect(200, me.call, "POST", me.api(`money/bank/${me.ids.model}`), { holder: "Test", sort_code: "010203", account_number: number });
  return { ...me, person, ask, see, run, bank, manager: second ? await person("manager") : null };
}

test("a run needs a second person once that's turned on", async () => {
  const me = await start();
  const { ask, run, see, manager } = me;
  const { id: early } = await ask(201, "POST", "", run(100));
  await ask(409, "POST", `/${early}/approve`, { version: 1 }, manager);
  await ask(400, "PUT", "/approval", { needed: "yes" });
  await ask(200, "PUT", "/approval", { needed: true });
  await ask(409, "PUT", "/approval", { needed: true });
  assert.ok((await see("team/notices", manager)).includes("made pay runs need a second person’s approval"));
  await ask(409, "POST", `/${early}/pay`, { version: 1, paid_on: day() }); // Drafts from before count too.
  await ask(200, "DELETE", `/${early}`);

  await me.bank("00000012");
  const { id } = await ask(201, "POST", "", run(50_000));
  const pay = (status, version, call) => ask(status, "POST", `/${id}/pay`, { version, paid_on: day() }, call);
  const approve = (status, version, call = manager) => ask(status, "POST", `/${id}/approve`, { version }, call);
  const own = await see(`money/runs/${id}`);
  assert.ok(own.includes("A second person hasn’t approved this yet.") && own.includes("Someone else who sees money has to approve it") && !own.includes("Approve this run") && !own.includes("Day it was paid") && !own.includes("Download the spreadsheet"));
  assert.ok((await see(`money/runs/${id}`, manager)).includes("Approve this run"));
  assert.ok((await see("todo", manager)).includes("Pay runs to approve"));
  assert.ok((await see("team/notices", manager)).includes("needs a second person’s approval"));
  assert.ok((await see("money/runs")).includes("needs a second person"));
  await approve(403, 1, me.call);
  for (const call of [me.call, manager]) await pay(409, 1, call);
  await ask(409, "GET", `/${id}/export`);
  await approve(409, 9);
  await approve(400, undefined);
  const both = await Promise.all([1, 2].map(() => manager("POST", me.api(`money/runs/${id}/approve`), { version: 1 })));
  assert.deepEqual(both.map(({ status }) => status).sort(), [200, 409]);
  const done = await see(`money/runs/${id}`);
  assert.ok(done.includes("Approved by The manager, ") && done.includes("Day it was paid") && done.includes("Download the spreadsheet"));
  assert.ok((await see("team/notices")).includes("The manager approved the pay run Pay test"));
  assert.ok(!(await see("todo", manager)).includes("Pay runs to approve"));

  // Changing it, taking the yes back, or a new bank account each need another look.
  await ask(200, "PUT", `/${id}`, run(60_000, { version: 1 }), manager);
  assert.ok((await see(`money/runs/${id}`)).includes("changed after it was approved"));
  await pay(409, 2);
  await approve(403, 2);
  await approve(200, 2, me.call);
  await ask(200, "DELETE", `/${id}/approve`);
  await ask(409, "DELETE", `/${id}/approve`);
  await pay(409, 2);
  await approve(200, 2, me.call);
  await me.bank("00000099");
  assert.ok((await see(`money/runs/${id}`)).includes("bank details changed after this was approved"));
  assert.match((await pay(409, 2)).error, /bank details changed/);
  await ask(409, "GET", `/${id}/export`);
  assert.throws(() => sql("UPDATE pay_runs SET state = 'paid', paid_on = '2026-01-01' WHERE id = ?", id), /payrun:/, "nor any other way");
  await approve(200, 2, me.call);
  await expect(200, me.call, "GET", me.api(`money/runs/${id}/export`));
  await pay(200, 2);
  assert.ok((await see(`money/runs/${id}`)).includes("Approved by"), "it stays on record");
  await ask(409, "DELETE", `/${id}/approve`);
  await ask(200, "POST", `/${id}/undo`, { version: 3 });
  await pay(409, 4);
  assert.throws(() => sql("UPDATE pay_runs SET state = 'paid', paid_on = '2026-01-01' WHERE id = ?", id), /payrun:unapproved/);
});

test("turning it on needs two people, and turning it off is seen", async () => {
  const alone = await start(false);
  assert.ok((await alone.see("money/runs/approval")).includes("You need a second owner or manager"));
  assert.match((await alone.ask(409, "PUT", "/approval", { needed: true })).error, /Nobody else/);
  const booker = await alone.person("booker");
  await alone.ask(409, "PUT", "/approval", { needed: true }); // A booker doesn't see money.
  await alone.ask(403, "PUT", "/approval", { needed: true }, booker);
  const { id } = await alone.ask(201, "POST", "", alone.run(100));
  await alone.ask(403, "POST", `/${id}/approve`, { version: 1 }, booker);
  assert.ok(!(await alone.see(`money/runs/${id}`)).includes("A second person"));

  const me = await start();
  await me.ask(200, "PUT", "/approval", { needed: true });
  const { id: theirs } = await me.ask(201, "POST", "", me.run(100));
  await alone.ask(404, "POST", `/${theirs}/approve`, { version: 1 });
  await alone.ask(404, "DELETE", `/${theirs}/approve`);
  await me.ask(200, "PUT", "/approval", { needed: false }, me.manager);
  assert.ok((await me.see("team/notices")).includes("turned off the second person’s approval"));
  await me.ask(200, "POST", `/${theirs}/pay`, { version: 1, paid_on: day() });
});
