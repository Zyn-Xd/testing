import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { agency } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";

const today = todayIn("Europe/London");

test("open private links are listed until they end or are cancelled", async () => {
  const [me, other] = [await agency(), await agency()];
  const read = async (from = me, call = from.call) => call("GET", from.page("team/links"));
  assert.match((await read()).data, /No links are open/);
  const [ada, client] = [await me.model("Ada"), await me.client("Acme")];
  const until = addDays(today, 9);
  const { path } = await me.send(201, "POST", `models/${ada}/card-links`, { until });
  await me.send(201, "POST", `models/${ada}/links`, { until });
  const job = await me.booking({ title: "Coat shoot", client_id: client, starts_on: today, ends_on: today }, [ada], "confirmed");
  await me.send(201, "POST", `bookings/${job}/share`, { until });
  const { id: pack } = await me.send(201, "POST", "castings/packages", { title: "Faces", intro: "", client_id: null, casting_id: null, models: [{ model_id: ada, note: "" }] });
  await me.send(201, "POST", `castings/packages/${pack}/links`, { name: "Sam", days: 7 });
  const invoice = (await me.send(201, "POST", "money/documents", { kind: "invoice", client_id: client, lines: [{ description: "Day", quantity: 100, unit_price: 5000, tax_rate: 0, model_id: null, commission: 0, expense_id: null }] })).id;
  await me.send(201, "POST", `money/documents/${invoice}/issue`, { version: 1 });
  await me.send(201, "POST", `money/documents/${invoice}/links`, { days: 7 });
  const kinds = ["Comp card", "Model’s own page", "Call sheet", "Package for a client", "Quote or invoice"];
  const shown = async () => { const rows = (await read()).data.split("<tbody>")[1] ?? ""; return kinds.filter((kind) => rows.includes(`>${kind}<`)); };
  assert.deepEqual(await shown(), kinds);
  const html = (await read()).data;
  assert.ok(html.includes("Faces, Sam") && html.includes("Coat shoot") && !html.includes(path.split("/").at(-1)), "never the link itself");
  sql("UPDATE card_links SET expires_on = ? WHERE model_id = ?", addDays(today, -1), ada);
  sql("UPDATE package_links SET cancelled_at = 1 WHERE package_id = ?", pack);
  assert.deepEqual(await shown(), ["Model’s own page", "Call sheet", "Quote or invoice"]);
  assert.match((await read(other)).data, /No links are open/);
  assert.equal((await read(me, await me.person("booker"))).status, 404, "it names invoices, so it is for managers");
});
