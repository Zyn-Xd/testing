import assert from "node:assert/strict";
import { test } from "node:test";
import { agency } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";

const idOf = (me, role) => sql("SELECT id FROM users WHERE email = ?", `${role}-${me.handle}@example.com`)[0].id;

test("comments show on the record and tell the people chosen", async () => {
  const me = await agency();
  const [ada, client, booker, viewer] = [await me.model("Ada"), await me.client("Acme"), await me.person("booker"), await me.person("viewer")];
  const job = await me.booking({ title: "Coat shoot" });
  const { id } = await me.send(201, "POST", "comments", { about: "model", record: ada, body: "Call her <b>first</b>", tell: [idOf(me, "booker"), "someone else"] });
  await me.send(201, "POST", "comments", { about: "client", record: client, body: "Pays late" }, booker);
  await me.send(201, "POST", "comments", { about: "job", record: job, body: "Van is booked" }, booker);
  const page = (await viewer("GET", me.page(`models/${ada}`))).data;
  assert.ok(page.includes("Call her &lt;b&gt;first") && !page.includes("Add a comment"));
  assert.ok((await me.call("GET", me.page(`clients/${client}`))).data.includes("Pays late"));
  assert.ok((await me.call("GET", me.page(`bookings/${job}`))).data.includes("Van is booked"));
  assert.match((await booker("GET", me.page("team/notices"))).data, /Test Person on Ada: Call her/);
  assert.doesNotMatch((await viewer("GET", me.page("team/notices"))).data, /Call her/);
  await me.send(403, "DELETE", `comments/${id}`, undefined, booker);
  await me.send(403, "POST", "comments", { about: "model", record: ada, body: "Hi" }, viewer);
  await me.send(200, "DELETE", `comments/${id}`);
  await me.send(404, "DELETE", `comments/${id}`);
});

test("comments stay in their workspace and are checked", async () => {
  const [me, other] = [await agency(), await agency()];
  const ada = await me.model("Ada");
  const { id } = await me.send(201, "POST", "comments", { about: "model", record: ada, body: "Private" });
  await other.send(404, "POST", "comments", { about: "model", record: ada, body: "Hi" });
  await other.send(404, "DELETE", `comments/${id}`);
  await me.send(400, "POST", "comments", { about: "model", record: ada, body: "  " });
  await me.send(400, "POST", "comments", { about: "model", record: ada, body: "x".repeat(2001) });
  await me.send(400, "POST", "comments", { about: "invoice", record: ada, body: "Hi" });
  // Someone from another workspace can't be told, even by id.
  await me.send(201, "POST", "comments", { about: "model", record: ada, body: "Psst", tell: [sql("SELECT id FROM users WHERE email = ?", other.email)[0].id] });
  assert.equal(sql("SELECT count(*) AS n FROM team_notices n JOIN users u ON u.id = n.user_id WHERE u.email = ?", other.email)[0].n, 0);
});
