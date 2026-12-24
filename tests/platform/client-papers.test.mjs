import assert from "node:assert/strict";
import { test } from "node:test";
import { agency, expect } from "./bookings-helper.mjs";
import { clientAccount } from "./client-helper.mjs";
import { sent } from "./contracts-helper.mjs";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";

const line = { description: "Shoot day", quantity: 100, unit_price: 50_000, tax_rate: 2000, model_id: null, commission: 0, expense_id: null };
const maker = (me) => async (kind, client_id, issue = true) => {
  const { id } = await me.send(201, "POST", "money/documents", { kind, client_id, lines: [line] });
  if (issue) await me.send(201, "POST", `money/documents/${id}/issue`, { version: 1 });
  return id;
};

test("only people the agency chose see quotes and invoices, and only their own", async () => {
  const me = await agency();
  const [acme, other] = [await me.client("Acme"), await me.client("Other")];
  const make = maker(me);
  const [invoice, draft, theirs, cancelled] = [await make("invoice", acme), await make("invoice", acme, false), await make("invoice", other), await make("invoice", acme)];
  await me.send(201, "POST", `money/documents/${cancelled}/void`, { version: 2, reason: "Sent twice" });
  const [boss, junior] = [await clientAccount(me, acme, { money: true }), await clientAccount(me, acme)];
  const list = await boss.page("papers");
  assert.ok(list.includes("Invoice INV-0001") && list.includes("£600.00") && !list.includes("INV-0003"));
  assert.ok((await boss.page()).includes("Invoice INV-0001"), "it's on their first page too");
  const page = await boss.page(`papers/${invoice}`);
  assert.ok(page.includes("Shoot day") && page.includes("£600.00"));
  for (const id of [draft, theirs, cancelled]) await boss.page(`papers/${id}`, 404);
  assert.ok((await boss.page("papers/statement")).includes("Still to pay: £600.00"));
  assert.ok((await boss.send(200, "GET", "statement")).includes("INV-0001"));
  assert.ok(!(await junior.page("papers")).includes("INV-0001") && !(await junior.page()).includes("INV-0001"));
  await junior.page(`papers/${invoice}`, 404);
  await junior.page("papers/statement", 404);
  await junior.send(403, "GET", "statement");
  // Someone who deals with money at the agency can change who sees it.
  const { id } = sql("SELECT user_id AS id FROM client_accounts a JOIN users u ON u.id = a.user_id WHERE u.email = ?", junior.email)[0];
  await me.send(403, "PUT", `clients/${acme}/accounts/${id}`, { money: true }, await me.person("booker"));
  await me.send(200, "PUT", `clients/${acme}/accounts/${id}`, { money: true });
  assert.ok((await junior.page("papers")).includes("INV-0001"));
});

test("a quote is answered once, and the agency hears about it", async () => {
  const me = await agency();
  const [acme, other] = [await me.client("Acme"), await me.client("Other")];
  const quote = await maker(me)("quote", acme);
  const [boss, junior, stranger] = [await clientAccount(me, acme, { money: true }), await clientAccount(me, acme), await clientAccount(me, other, { money: true })];
  await junior.send(403, "POST", `papers/${quote}`, { answer: "accepted", name: "Cam" });
  await stranger.send(404, "POST", `papers/${quote}`, { answer: "accepted", name: "Cam" });
  await boss.send(400, "POST", `papers/${quote}`, { answer: "maybe", name: "Cam" });
  const answers = await Promise.all([1, 2, 3].map(() => boss.call("POST", `/api/studio/as/${acme}/papers/${quote}`, { answer: "accepted", name: "Cam Client" })));
  assert.deepEqual(answers.map((one) => one.status).sort(), [200, 409, 409]);
  assert.ok((await boss.page(`papers/${quote}`)).includes("Cam Client"));
  assert.ok((await expect(200, me.call, "GET", me.page("team/notices"))).includes("QUO-0001 was accepted."));
});

test("invoices follow a client that was merged", async () => {
  const me = await agency();
  const [acme, old] = [await me.client("Acme"), await me.client("Acme Ltd")];
  const invoice = await maker(me)("invoice", old);
  const boss = await clientAccount(me, acme, { money: true });
  await boss.page(`papers/${invoice}`, 404);
  await me.send(200, "POST", `clients/${acme}/merge`, { from: old });
  assert.ok((await boss.page("papers")).includes("INV-0001"));
  await boss.page(`papers/${invoice}`);
});

test("a client reads the contracts they were asked to sign and no others", async () => {
  const me = await agency();
  const acme = await me.client("Acme");
  const cam = await clientAccount(me, acme);
  const contract = async (title, email) => {
    const made = await sent(me, { body: `The text of ${title}.`, values: {}, signers: [{ name: "Cam", part: "Client", email }] });
    const id = made.path.split("/").at(-1);
    sql("UPDATE contract_documents SET client_id = ? WHERE id = ?", acme, id);
    return id;
  };
  const [own, colleague] = [await contract("ours", cam.email), await contract("theirs", `else-${me.handle}@example.com`)];
  const list = await cam.page("papers");
  assert.ok(list.includes(own) && !list.includes(colleague));
  assert.ok((await cam.page(`papers/contracts/${own}`)).includes("The text of ours."));
  await cam.page(`papers/contracts/${colleague}`, 404);
  await expect(404, me.call, "GET", `/client/${acme}/papers/contracts/${own}`);
  await expect(401, visitor(), "GET", `/api/studio/as/${acme}/statement`);
});
