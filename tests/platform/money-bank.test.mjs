import assert from "node:assert/strict";
import { test } from "node:test";
import { ibanOk, isFresh, readBankText, spaced } from "../../lib/platform/money/bank-rules.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { account } from "./me-helper.mjs";

const uk = { holder: "Ada L", sort_code: "12-34-56", account_number: "0123 4567", iban: "", bic: "" };
const IBAN = "GB82WEST12345698765432";

test("an IBAN has to add up, and numbers have to be the right shape", () => {
  for (const good of [IBAN, "DE89370400440532013000", "FR1420041010050500013M02606", "NL91ABNA0417164300"]) assert.ok(ibanOk(good), good);
  for (const bad of ["GB82WEST12345698765423", "GB28WEST12345698765432", "GB82", "", "gb82west12345698765432", `${IBAN}!`]) assert.ok(!ibanOk(bad), bad);
  assert.deepEqual(readBankText(uk), { ...uk, sort_code: "123456", account_number: "01234567" });
  assert.deepEqual(readBankText({ holder: "A", sort_code: "", account_number: "", iban: "gb82 west 1234 5698 7654 32", bic: "deutdeff" }), { holder: "A", sort_code: "", account_number: "", iban: IBAN, bic: "DEUTDEFF" });
  for (const part of [{ sort_code: "12345" }, { sort_code: "" }, { account_number: "1234567" }, { account_number: "1234567x" }, { iban: IBAN }, { bic: "DEUTDEFF" }, { sort_code: "", account_number: "" }, { sort_code: "", account_number: "", bic: "DEUTDEFF" }, { sort_code: "", account_number: "", iban: IBAN, bic: "DEUT" }]) {
    const said = readBankText({ ...uk, ...part });
    assert.equal(typeof said, "string", JSON.stringify(part));
    assert.ok(!/\d{3}/.test(said), "never repeats a number");
  }
  assert.deepEqual(spaced({ sort_code: "123456", account_number: "01234567", iban: "", bic: "" }), [["Sort code", "12-34-56"], ["Account number", "01234567"]]);
  assert.deepEqual(spaced({ sort_code: "", account_number: "", iban: IBAN, bic: "" }), [["IBAN", "GB82 WEST 1234 5698 7654 32"]]);
  assert.deepEqual([isFresh(0, 30 * 86_400_000 - 1), isFresh(0, 30 * 86_400_000)], [true, false]);
});

/** Everywhere a number could be left behind. */
const written = (org) => JSON.stringify([sql("SELECT action, subject FROM activity WHERE org_id = ?", org), sql("SELECT text, path FROM team_notices WHERE org_id = ?", org), sql("SELECT text FROM model_news WHERE org_id = ?", org)]);

test("bank details are masked, shown only when asked, and every look is written down", async () => {
  const [me, other] = [await agency(), await agency()];
  const [ada, booker] = [await me.model("Ada"), await me.person("booker")];
  const at = `money/bank/${ada}`;
  await me.send(200, "POST", at, uk);
  const page = await expect(200, me.call, "GET", me.page(`money/models/${ada}`));
  assert.ok(page.includes("account ending 4567") && !page.includes("01234567") && !page.includes("123456") && page.includes("New in the last 30 days"));
  assert.deepEqual(await me.send(200, "POST", `${at}/show`), { holder: "Ada L", sort_code: "123456", account_number: "01234567", iban: "", bic: "" });
  const [{ id: org }] = sql("SELECT id FROM orgs WHERE handle = ?", me.handle);
  const lines = () => sql("SELECT action FROM activity WHERE org_id = ? AND subject_id = ? AND action LIKE '%bank%' ORDER BY created_at, rowid", org, ada).map((line) => line.action);
  assert.deepEqual(lines(), ["changed the bank details of", "looked at the bank details of"]);
  // Saving the same again isn't a change, so it can't make old details look new or reset the clock.
  sql("UPDATE pay_details SET changed_at = 5 WHERE model_id = ?", ada);
  await me.send(200, "POST", at, uk);
  assert.equal(sql("SELECT changed_at FROM pay_details WHERE model_id = ?", ada)[0].changed_at, 5);
  assert.equal(lines().length, 2);
  assert.ok(!(await expect(200, me.call, "GET", me.page(`money/models/${ada}`))).includes("New in the last 30 days"));

  await me.send(400, "POST", at, { ...uk, sort_code: "", account_number: "", iban: "GB82WEST12345698765423" });
  await me.send(400, "POST", at, { ...uk, holder: "" });
  for (const [method, path, body] of [["POST", at, uk], ["POST", `${at}/show`], ["DELETE", at]]) {
    await me.send(403, method, path, body, booker);
    await other.send(404, method, path, body);
  }
  const model = JSON.stringify([await booker("GET", me.page(`models/${ada}`)), (await me.call("GET", me.api("team/backup"))).data]);
  assert.ok(!model.includes("01234567") && !model.includes("Ada L"));
  await me.send(200, "DELETE", at);
  await me.send(409, "DELETE", at);
  await me.send(404, "POST", `${at}/show`);
  assert.ok(!/4567|1234|Ada L/.test(written(org)));
});

test("a model changes their own with their password, the agency hears, and erasing them removes it", async () => {
  const me = await agency();
  const ada = await me.model("Ada");
  await me.person("booker");
  const mine = await account(me, ada);
  assert.ok((await mine.page("profile")).includes(`${mine.base}/bank`));
  const password = "a long test password";
  await mine.send(403, "POST", "bank", { ...uk, password: "not my password" });
  await mine.send(400, "POST", "bank", { ...uk, account_number: "12", password });
  assert.equal(sql("SELECT count(*) AS n FROM pay_details WHERE model_id = ?", ada)[0].n, 0);
  await mine.send(200, "POST", "bank", { ...uk, sort_code: "", account_number: "", iban: IBAN, password });
  const own = await mine.page("bank");
  assert.ok(own.includes("IBAN ending 5432") && own.includes("by you") && !own.includes(IBAN) && !own.includes("Show the bank"));
  assert.equal((await mine.call("POST", `/api/studio${mine.base}/bank/show`)).status, 404);
  const [{ id: org }] = sql("SELECT id FROM orgs WHERE handle = ?", me.handle);
  const told = sql("SELECT u.email, n.text, n.path FROM team_notices n JOIN users u ON u.id = n.user_id WHERE n.org_id = ? AND n.text LIKE '%bank details%'", org);
  assert.deepEqual(told.map((n) => [n.email, n.path]), [[me.email, `money/models/${ada}`]], "only people who see money");
  // The agency changing them is news for the model, who may not have asked for it.
  await me.send(200, "POST", `money/bank/${ada}`, uk);
  assert.ok((await mine.page()).includes("Your agency changed the bank account"));
  await mine.send(200, "DELETE", "bank");
  await mine.send(200, "POST", "bank", { ...uk, password });
  assert.ok(!/4567|5432|Ada L/.test(written(org)));

  sql("UPDATE models SET status = 'archived' WHERE id = ?", ada);
  assert.equal((await mine.call("GET", `${mine.base}/bank`)).status, 404, "archived");
  await me.send(200, "POST", "erase", { kind: "models", id: ada, password });
  assert.equal(sql("SELECT count(*) AS n FROM pay_details WHERE model_id = ?", ada)[0].n, 0);
  assert.ok(!/Ada/.test(written(org)), written(org));
});
