import assert from "node:assert/strict";
import { test } from "node:test";
import { fill, gapsFor, mailLink, starters, unknownGaps } from "../../lib/platform/messages/words.ts";
import { agency } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";

test("gaps are filled, and the ones we can't fill are named", () => {
  assert.deepEqual(fill("Hi {First Name}, {dates} at {call time}. {call time}!", { "first name": "Ada", dates: "4 May" }), { text: "Hi Ada, 4 May at {call time}. {call time}!", empty: ["{call time}"] });
  assert.equal(fill("{constructor} {name}", { name: "{agency}", agency: "No" }).text, "{constructor} {agency}", "values aren't filled again");
  assert.deepEqual(unknownGaps("client", "{name} {dates} {dates} {fee}"), ["{dates}", "{fee}"]);
  for (const t of starters) assert.deepEqual(unknownGaps(t.about, t.subject + t.body), [], t.name);
  assert.ok(!Object.values(gapsFor).flat().some((gap) => /fee|money/.test(gap)));
  assert.equal(mailLink("a+b@example.com", "Hi & bye", "One\nTwo"), "mailto:a%2Bb@example.com?subject=Hi%20%26%20bye&body=One%0D%0ATwo");
});

test("templates belong to a workspace and are checked", async () => {
  const [me, other] = [await agency(), await agency()];
  const booker = await me.person("booker");
  const good = { name: "Hello", about: "job", subject: "{booking}", body: "Hi {first name}" };
  const { id } = await me.send(201, "POST", "messages", good, booker);
  await me.send(409, "POST", "messages", { ...good, name: "HELLO" });
  for (const bad of [{ name: "" }, { about: "team" }, { body: "" }, { body: "{fee}" }, { about: "client" }]) await me.send(400, "POST", "messages", { ...good, name: "Other", ...bad });
  await me.send(403, "POST", "messages", good, await me.person("viewer"));
  await other.send(404, "PUT", `messages/${id}`, good);
  await other.send(404, "DELETE", `messages/${id}`);
  await me.send(200, "PUT", `messages/${id}`, { ...good, body: "Dear {name}" });
  await me.send(201, "POST", "messages/starters");
  await me.send(201, "POST", "messages/starters");
  assert.equal(sql("SELECT count(*) AS n FROM message_templates WHERE org_id = (SELECT id FROM orgs WHERE handle = ?)", me.handle)[0].n, 1 + starters.length);
  assert.ok((await booker("GET", me.page("messages"))).data.includes("Your booking is confirmed"));
  await me.send(200, "DELETE", `messages/${id}`);
});

test("a message can go to the people on a booking and to nobody else's", async () => {
  const [me, other] = [await agency(), await agency()];
  const ada = await me.model("Ada Young");
  const client = await me.client("Acme");
  sql("UPDATE models SET email = 'ada@example.com' WHERE id = ?", ada);
  sql("INSERT INTO model_details (model_id, org_id, born_on) SELECT id, org_id, date('now', '-16 years') FROM models WHERE id = ?1 ON CONFLICT (model_id) DO UPDATE SET born_on = excluded.born_on", ada);
  await me.send(201, "POST", `clients/${client}/contacts`, { name: "Cat Buyer", email: "cat@example.com", role: "", phone: "", main: true });
  const id = await me.booking({ title: "Coats", client_id: client, starts_on: "2027-05-04", ends_on: "2027-05-05" }, [ada]);
  await me.send(201, "POST", "messages/starters");
  const look = async (query, call = me.call, from = me) => call("GET", from.page(`messages/write?${query}`));
  const page = (await look(`job=${id}`)).data;
  assert.ok(page.includes("Ada Young, model (ada@example.com)") && page.includes("Cat Buyer, client contact (cat@example.com)"));
  assert.ok(page.includes("Ada Young is under 18") && page.includes("Are you free?") && !page.includes("Thank you to a client"));
  assert.ok((await look(`client=${client}`)).data.includes("Thank you to a client"));
  assert.ok((await look(`model=${ada}`)).data.includes("Please update your details"));
  assert.equal((await look(`job=${id}`, other.call, other)).status, 404);
  assert.equal((await look("job=none")).status, 404);
  assert.equal((await look("")).status, 404);
  assert.equal((await look(`job=${id}`, await me.person("viewer"))).status, 404);
});
