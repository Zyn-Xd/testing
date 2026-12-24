import assert from "node:assert/strict";
import { test } from "node:test";
import { todayIn } from "../../lib/platform/bookings/days.ts";
import { subjectKeys, subjects } from "../../lib/platform/reports/subjects.ts";
import { sql } from "./clients-db.mjs";
import { moneyWorkspace } from "./money-seed.mjs";
import { addPerson } from "./team-steps.mjs";

const year = todayIn("Europe/London").slice(0, 4);
const rows = (csv) => csv.replace(/^\ufeff/, "").trim().split("\r\n").map((line) => line.split(","));
const own = (me, method, path = "", body, call = me.call) => call(method, me.api(`reports/own${path}`), body);
const run = async (me, query, call = me.call) => { const answer = await own(me, "GET", `/run?${query}`, undefined, call); assert.equal(answer.status, 200, `${query}: ${JSON.stringify(answer.data).slice(0, 200)}`); return rows(answer.data); };

/** The booking from the seed, given dates, and a second one with the same model and another. */
async function busy() {
  const me = await moneyWorkspace();
  const { org, client, model, job } = me.ids;
  sql("UPDATE jobs SET starts_on = ?, ends_on = ? WHERE id = ?", `${year}-02-03`, `${year}-02-04`, job);
  const [second, other] = [crypto.randomUUID(), crypto.randomUUID()];
  sql("INSERT INTO models (id, org_id, name, created_at, updated_at) VALUES (?, ?, 'Bea', 0, 0)", other, org);
  sql("INSERT INTO model_labels (model_id, org_id, kind, label) VALUES (?, ?, 'tag', 'Curve')", other, org);
  sql("INSERT INTO jobs (id, org_id, client_id, title, status, starts_on, ends_on, created_at, updated_at) VALUES (?, ?, NULL, '=HYPERLINK(1)', 'done', ?, ?, 0, 0)", second, org, `${year}-05-01`, `${year}-05-01`);
  for (const [id, fee] of [[model, 20_000], [other, 5_000]]) sql("INSERT INTO job_models (job_id, model_id, org_id, fee) VALUES (?, ?, ?, ?)", second, id, org, fee);
  return { ...me, second, other, client, model };
}

test("a report lists, groups and adds up", async () => {
  const me = await busy();
  const list = await run(me, "subject=bookings&column=title&column=client&column=fees");
  assert.deepEqual(list, [["Booking", "Client", "Fees (GBP)"], ["'=HYPERLINK(1)", "", "250"], ["Test booking", "Test client", "1000.01"]], "newest first, and no formula runs");
  const months = await run(me, "subject=bookings&group=month&how=sum&of=fees");
  assert.equal(months.length, 13, "a month with nothing is there too");
  assert.deepEqual([months[2], months[5], months[3]], [["February " + year, "1", "1000.01"], ["May " + year, "1", "250"], ["March " + year, "0", "0"]]);
  assert.deepEqual((await run(me, "subject=bookings&group=quarter&how=average&of=days"))[1], [`${year} Q1`, "1", "2"]);
  assert.deepEqual(await run(me, "subject=bookings&group=model&how=sum&of=fees"), [["Model", "Number of bookings", '"Fees', ' added up (GBP)"'], ["Test model", "2", "1200.01"], ["Bea", "1", "50"]], "each model's own fee");
  assert.deepEqual((await run(me, `subject=bookings&model=${me.other}&column=fees`))[1], ["50"], "only the fee of the model it is about");
  assert.deepEqual((await run(me, "subject=bookings&label=curve&group=model")).slice(1), [["Bea", "1"]]);
  assert.deepEqual((await run(me, "subject=bookings&group=client")).slice(1).sort(), [["No client", "1"], ["Test client", "1"]]);
  assert.deepEqual((await run(me, "subject=bookings&status=done&group=status")).slice(1), [["Done", "1"]]);
  assert.equal((await run(me, "subject=bookings&period=last-year&column=title")).length, 1);
  const page = await me.call("GET", me.page("reports/own/new?subject=bookings&group=month&how=sum&of=fees"));
  assert.ok(page.data.includes("2 bookings. Fees, added up: £1,250.01.") && page.data.includes("<table") && page.data.includes(`March ${year}`));
  assert.equal((await me.call("GET", me.page("reports/own/new?period=dates&from=2020-01-01&to=2010-01-01"))).status, 200, "a mistake is explained, not a broken page");
});

test("invoices take credit notes off and leave void ones out", async () => {
  const me = await busy();
  const id = await me.issued("invoice", { lines: [me.line()] });
  assert.equal((await me.send("POST", `documents/${id}/credit`, { version: 2, reason: "Late", lines: [{ line_id: me.lines(id)[0].id, amount: 10_000 }] })).status < 300, true);
  assert.deepEqual((await run(me, "subject=invoices&group=client&how=sum&of=net")).slice(1), [["Test client", "2", "400"]]);
  assert.deepEqual((await run(me, "subject=invoices&column=number&column=owed")).slice(1).sort(), [["CN-0001", "0"], ["INV-0001", "480"]]);
});

test("every choice there is makes a report that runs", async () => {
  const me = await busy();
  const queries = subjectKeys.flatMap((key) => {
    const subject = subjects[key];
    const all = Object.keys(subject.columns).map((name) => `column=${name}`).join("&");
    const sums = Object.entries(subject.columns).filter(([, { kind }]) => kind === "number" || kind === "money").map(([name]) => name);
    const filters = Object.keys(subject.filters).map((name) => `${name}=none`).join("&");
    return [`subject=${key}&${all}&${filters}`, ...Object.keys(subject.days).map((by) => `subject=${key}&${all}&by=${by}&how=average&of=${sums[0]}`), ...["month", "year", ...Object.keys(subject.groups)].flatMap((group) => sums.map((of) => `subject=${key}&group=${group}&how=sum&of=${of}&${group === "month" ? filters : ""}`))];
  });
  assert.ok(queries.length > 80, String(queries.length));
  for (let i = 0; i < queries.length; i += 8) await Promise.all(queries.slice(i, i + 8).map((query) => run(me, query)));
});

test("a saved report opens with the rights of whoever opens it", async () => {
  const me = await busy();
  const [booker, viewer] = [await addPerson(me, "booker"), await addPerson(me, "viewer")];
  const save = async (name, query, shared = true, call = me.call) => { const answer = await own(me, "POST", "", { name, query, shared }, call); assert.equal(answer.status, 201, JSON.stringify(answer.data)); return answer.data.id; };
  const fees = await save("Everyone’s work", "subject=bookings&group=client&how=sum&of=fees&column=title&column=fees");
  const listed = await save("One by one", "subject=bookings&column=title&column=fees");
  const invoices = await save("Billing", "subject=invoices");
  const secret = await save("Just me", "subject=bookings", false);
  const page = (id, call) => call("GET", me.page(`reports/own/${id}`));
  assert.ok((await page(fees, me.call)).data.includes("£1,000.01"));
  for (const { call } of [booker, viewer]) {
    for (const id of [fees, listed]) {
      const { status, data } = await page(id, call);
      assert.equal(status, 200);
      assert.ok(data.includes("Parts of this report aren’t shown") && !/£|1,000|1000\.01|100001|Fees|of=fees/.test(data), "no amounts, and no trace of them in the page's data");
    }
    for (const id of [invoices, secret]) assert.equal((await page(id, call)).status, 404);
    const { reports } = (await own(me, "GET", "", undefined, call)).data;
    assert.deepEqual(reports.map((r) => r.name).sort(), ["Everyone’s work", "One by one"]);
    assert.ok(!JSON.stringify(reports).includes("fees"));
    assert.ok(!(await run(me, "subject=bookings&column=title&column=fees", call)).flat().some((cell) => /Fees|1000/.test(cell)));
    assert.equal((await own(me, "GET", "/run?subject=invoices", undefined, call)).status, 404);
    assert.equal((await call("GET", me.page("reports/own/new?subject=expenses"))).status, 404);
    assert.equal((await own(me, "DELETE", `/${fees}`, undefined, call)).status, 403);
  }
  assert.equal((await own(me, "POST", "", { name: "x", query: "subject=bookings" }, viewer.call)).status, 403);
  assert.equal((await own(me, "POST", "", { name: "x", query: "subject=expenses" }, booker.call)).status, 400);
  // A manager can change a shared one but not take it away from its maker, and a private one isn't theirs to see.
  const hers = await save("Mine", "subject=castings", true, booker.call);
  const hidden = await save("Hidden", "subject=castings", false, booker.call);
  assert.equal((await own(me, "PUT", `/${hers}`, { name: "Ours", query: "subject=models", shared: true })).status, 200);
  assert.equal((await own(me, "PUT", `/${hers}`, { name: "Ours", query: "subject=models", shared: false })).status, 409);
  assert.equal((await own(me, "DELETE", `/${hidden}`)).status, 404);
  // Leaving takes what was private and leaves what was shared.
  assert.equal((await me.call("DELETE", me.api(`team/members/${booker.id}`))).status, 200);
  assert.deepEqual(sql("SELECT name FROM own_reports WHERE id IN (?, ?)", hers, hidden).map((r) => r.name), ["Ours"]);
  assert.ok((await me.call("GET", me.page("reports/own"))).data.includes("Ours"));
});

test("nothing is shared between workspaces", async () => {
  const [me, other] = [await busy(), await busy()];
  const { id } = (await own(me, "POST", "", { name: "Ours", query: "subject=bookings", shared: true })).data;
  for (const [method, body] of [["PUT", { name: "x", query: "subject=bookings" }], ["DELETE"]]) assert.equal((await own(other, method, `/${id}`, body)).status, 404);
  assert.equal((await other.call("GET", other.page(`reports/own/${id}`))).status, 404);
  for (const filter of [`client=${me.client}`, `model=${me.model}`]) {
    assert.equal((await own(other, "POST", "", { name: "x", query: `subject=bookings&${filter}` })).status, 404, filter);
    assert.equal((await run(other, `subject=bookings&column=title&${filter}`)).length, 1, "nothing found");
    assert.ok((await other.call("GET", other.page(`reports/own/new?subject=bookings&${filter}`))).data.includes("isn’t here any more"));
  }
  for (const key of subjectKeys) assert.ok(!JSON.stringify(await run(other, `subject=${key}&period=year&${Object.keys(subjects[key].columns).map((c) => `column=${c}`).join("&")}`)).includes(me.handle), key);
});

test("a report about one client follows a merge and goes when they're erased", async () => {
  const me = await busy();
  const add = async (name) => (await me.call("POST", me.api("clients"), { name, type: "brand" })).data.id;
  const [keep, from] = [await add("Quillworks"), await add("Quillworks Ltd")];
  const { id } = (await own(me, "POST", "", { name: "Their year", query: `subject=bookings&client=${from}`, shared: true })).data;
  assert.equal((await me.call("POST", me.api(`clients/${keep}/merge`), { from })).status, 200);
  assert.ok((await me.call("GET", me.page(`reports/own/${id}`))).data.includes("for Quillworks"));
  assert.equal((await me.call("PUT", me.api(`clients/${keep}/status`), { status: "archived" })).status, 200);
  assert.equal((await me.call("POST", me.api("erase"), { kind: "clients", id: keep, password: me.password })).status, 200);
  assert.equal((await me.call("GET", me.page(`reports/own/${id}`))).status, 404, "it doesn't quietly become a report on everyone");
});
