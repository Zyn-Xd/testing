import assert from "node:assert/strict";
import { test } from "node:test";
import { agency, expect } from "./bookings-helper.mjs";
import { account } from "./me-helper.mjs";
import { day, moneyWorkspace, sql } from "./money-seed.mjs";

const pdf = Uint8Array.from("%PDF-1.4 receipt", (letter) => letter.charCodeAt(0));
const cost = (rest = {}, receipt = false) => {
  const data = new FormData();
  for (const [key, value] of Object.entries({ what: "Train to Leeds", amount: 4250, spent_on: day(-1), ...rest })) data.set(key, value);
  if (receipt) data.set("file", new File([pdf], "Ticket.pdf"));
  return data;
};
const expenses = (org) => sql("SELECT * FROM money_expenses WHERE org_id = ?", org);

test("a cost goes from asked, to agreed, to paid back, and is charged on once", async () => {
  const me = await moneyWorkspace();
  const { model, job, org, client } = me.ids;
  const mine = await account(me, model);
  const move = (status, id, body, call = me.call) => expect(status, call, "PUT", me.api(`money/claims/${id}`), body);
  const { id } = await mine.send(201, "POST", "costs", cost({ job_id: job }, true));
  const page = await mine.page("costs");
  for (const text of ["Train to Leeds", "£42.50", "Waiting for an answer", "Test booking", "Take back"]) assert.ok(page.includes(text), text);
  const list = await expect(200, me.call, "GET", me.page("money/claims"));
  for (const text of ["Train to Leeds", "To answer (1)", "Charge it on to Test client", "Receipt"]) assert.ok(list.includes(text), text);
  assert.ok((await expect(200, me.call, "GET", me.page("todo"))).includes("Models’ costs to answer"));
  assert.ok((await expect(200, me.call, "GET", me.page("team/notices"))).includes("asks you to pay back a cost: Train to Leeds"));

  await move(409, id, { step: "paid", paid_on: day() });
  await move(400, id, { step: "refuse", reply: "" });
  await move(400, id, { step: "agree", category: "Yachts" });
  const both = await Promise.all([1, 2].map(() => me.call("PUT", me.api(`money/claims/${id}`), { step: "agree", category: "Travel", rebill: "on" })));
  assert.deepEqual(both.map((answer) => answer.status).sort(), [200, 409]);
  const made = expenses(org);
  assert.equal(made.length, 1, "agreeing twice makes one expense");
  assert.deepEqual([made[0].amount, made[0].category, made[0].rebill, made[0].client_id, made[0].job_id, made[0].supplier], [4250, "Travel", 1, client, job, "A model"]);
  assert.ok((await mine.page("costs")).includes("has agreed to pay you back £42.50."));
  assert.ok((await mine.page()).includes("Your agency will pay you back for: Train to Leeds"));
  await mine.send(409, "DELETE", `costs/${id}`);

  await move(400, id, { step: "paid", paid_on: day(3) });
  await move(400, id, { step: "paid", paid_on: day(-9) });
  await move(200, id, { step: "paid", paid_on: day() });
  assert.ok((await mine.page("costs")).includes("Paid back"));
  assert.equal(sql("SELECT count(*) AS n FROM activity WHERE org_id = ? AND subject_id = ? AND action LIKE '%a cost of'", org, model)[0].n, 2);

  // Undoing takes the expense away, but not once a client has been invoiced for it.
  await move(200, id, { step: "back" });
  assert.equal(expenses(org).length, 0);
  assert.ok(!(await mine.page()).includes("You’ve been paid back"));
  await move(200, id, { step: "agree", category: "Travel", rebill: "on" });
  await me.draft("invoice", { lines: [me.line({ description: "Train", unit_price: 4250, expense_id: expenses(org)[0].id })] });
  const { error } = await move(409, id, { step: "back" });
  assert.match(error, /on an invoice/);
  assert.equal(sql("SELECT state FROM model_claims WHERE id = ?", id)[0].state, "agreed");
  await expect(200, me.call, "PUT", me.api(`models/${model}/status`), { status: "archived" });
  assert.match((await expect(409, me.call, "POST", me.api("erase"), { kind: "models", id: model, password: me.password, name: "Test model" })).error, /pay back a cost/);
});

test("a model claims only for their own work, and takes back only what is unanswered", async () => {
  const me = await agency();
  const [ada, bea, client] = [await me.model("Ada"), await me.model("Bea"), await me.client("Acme")];
  const [mine, beas] = [await account(me, ada), await account(me, bea)];
  const [hers, asked] = [await me.booking({ client_id: client, starts_on: day(-3), title: "Bea’s shoot" }, [bea], "confirmed"), await me.booking({ client_id: client, title: "Only asked" }, [ada])];
  for (const job_id of [hers, asked]) await mine.send(404, "POST", "costs", cost({ job_id }));
  const page = await mine.page("costs");
  assert.ok(!page.includes("Bea’s shoot") && !page.includes("Only asked"));
  for (const bad of [{ amount: 0 }, { amount: "1.5" }, { spent_on: day(3) }, { what: " " }]) await mine.send(400, "POST", "costs", cost(bad));

  const { id } = await mine.send(201, "POST", "costs", cost({}, true));
  const [{ file_id: file }] = sql("SELECT file_id FROM model_claims WHERE id = ?", id);
  await mine.send(200, "GET", `files/${file}`);
  await beas.send(404, "GET", `files/${file}`);
  await beas.send(409, "DELETE", `costs/${id}`);
  await mine.send(404, "DELETE", `files/${file}`);
  assert.ok(!(await mine.page("files")).includes("Ticket.pdf"), "receipts are with their costs");

  // Receipts are money, so a booker sees neither the list nor the file.
  const [booker, other] = [await me.person("booker"), await agency()];
  await me.send(404, "GET", `files/${file}`, undefined, booker);
  await me.send(403, "PUT", `money/claims/${id}`, { step: "refuse", reply: "No" }, booker);
  await expect(404, booker, "GET", me.page("money/claims"));
  await other.send(404, "PUT", `money/claims/${id}`, { step: "refuse", reply: "No" });
  await me.send(400, "PUT", `money/claims/${id}`, { step: "agree", category: "Travel", rebill: "on" });

  await mine.send(200, "DELETE", `costs/${id}`);
  assert.equal(sql("SELECT count(*) AS n FROM files WHERE id = ?", file)[0].n, 0, "the receipt goes with it");
  const { id: again } = await mine.send(201, "POST", "costs", cost({ what: "Taxi" }));
  await me.send(200, "PUT", `money/claims/${again}`, { step: "refuse", reply: "The client paid for the car" });
  assert.ok((await mine.page("costs")).includes("They said: The client paid for the car"));
});
