import assert from "node:assert/strict";
import { test } from "node:test";
import { agency, expect } from "./bookings-helper.mjs";
import { clientAccount } from "./client-helper.mjs";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";
import { account } from "./me-helper.mjs";

const inbox = (me, call = me.call, view = "waiting") => expect(200, call, "GET", me.page(`inbox?view=${view}`));

test("a model writes, the agency answers, and each side sees what is new", async () => {
  const me = await agency();
  const ada = await me.model("Ada");
  const mine = await account(me, ada);
  const { id } = await mine.send(201, "POST", "messages", { subject: "Monday’s call time", body: "Can I come at ten?" });
  assert.ok((await inbox(me)).includes("Monday’s call time"));
  assert.ok((await expect(200, me.call, "GET", me.page("todo"))).includes("Messages to answer"));
  assert.ok((await inbox(me)).includes(", 1 new"), "the menu counts it");
  const [{ last_at }] = sql("SELECT last_at FROM talks WHERE id = ?", id);
  await me.send(200, "POST", `inbox/${id}/seen`, { at: last_at });
  assert.ok(!(await inbox(me)).includes(", 1 new"));
  await me.send(201, "POST", `inbox/${id}`, { body: "Ten is fine." });
  assert.ok(!(await inbox(me)).includes("Monday’s call time"), "it's their turn now");
  assert.ok((await expect(200, me.call, "GET", me.page(`inbox/${id}`))).includes("Not read yet."));
  assert.ok((await mine.page()).includes("New message: Monday’s call time") && (await mine.page()).includes(", 1 new"));
  assert.ok((await mine.page(`messages/${id}`)).includes("Ten is fine."));
  await mine.send(200, "POST", `messages/${id}/seen`, { at: Date.now() });
  assert.ok((await expect(200, me.call, "GET", me.page(`inbox/${id}`))).includes("Read by Ada Test."));
  // Putting it away hides it from the list until someone writes again.
  await me.send(200, "PUT", `inbox/${id}`, { closed: true });
  assert.ok(!(await inbox(me, me.call, "open")).includes("Monday’s call time"));
  await mine.send(201, "POST", `messages/${id}`, { body: "Thanks!" });
  await mine.send(201, "POST", `messages/${id}`, { body: "See you then." });
  assert.ok((await inbox(me)).includes("See you then."));
  assert.ok((await expect(200, me.call, "GET", me.page("team/notices"))).includes("Ada wrote to you: Monday’s call time"));
  assert.equal(sql("SELECT id FROM team_notices WHERE path = ?", `inbox/${id}`).length, 1, "one notice, however many messages");
});

test("nobody else can read or write in a conversation", async () => {
  const [me, other] = [await agency(), await agency()];
  const [ada, bea, acme] = [await me.model("Ada"), await me.model("Bea"), await me.client("Acme")];
  const [mine, hers, cam] = [await account(me, ada), await account(me, bea, { name: "Bea Test" }), await clientAccount(me, acme)];
  const { id } = await mine.send(201, "POST", "messages", { subject: "Private thing", body: "Only for you" });
  const viewer = await me.person("viewer");
  for (const [verb, at, body] of [["POST", "", { body: "x" }], ["POST", "/seen", { at: 1 }], ["DELETE", "/lines/x"]]) {
    await hers.send(404, verb, `messages/${id}${at}`, body);
    await cam.send(404, verb, `messages/${id}${at}`, body);
    await other.send(404, verb, `inbox/${id}${at}`, body);
    await me.send(403, verb, `inbox/${id}${at}`, body, viewer);
    await expect(401, visitor(), verb, `/api/studio/me/${ada}/messages/${id}${at}`, body);
  }
  await expect(404, hers.call, "GET", `/me/${bea}/messages/${id}`);
  await cam.page(`messages/${id}`, 404);
  await expect(404, viewer, "GET", me.page("inbox"));
  await expect(404, other.call, "GET", other.page(`inbox/${id}`));
  await other.send(409, "POST", "inbox", { models: [ada], subject: "Hello", body: "Come to us" });
  await mine.send(400, "POST", "messages", { subject: "", body: "x" });
  await mine.send(400, "POST", `messages/${id}`, { body: " " });
});

test("messages about money stay with people who see fees, on both sides", async () => {
  const me = await agency();
  const [ada, acme] = [await me.model("Ada"), await me.client("Acme")];
  const [mine, boss, junior] = [await account(me, ada), await clientAccount(me, acme, { money: true }), await clientAccount(me, acme)];
  const booker = await me.person("booker");
  const { id } = await mine.send(201, "POST", "messages", { subject: "My April pay", body: "Is it 400?", money: "on" });
  assert.ok((await inbox(me)).includes("My April pay") && !(await inbox(me, booker)).includes("My April pay"));
  await me.send(404, "POST", `inbox/${id}`, { body: "Hi" }, booker);
  assert.ok(!(await expect(200, booker, "GET", me.page("team/notices"))).includes("My April pay"));
  assert.ok(!(await expect(200, booker, "GET", me.page("todo"))).includes("My April pay"));
  await me.send(403, "POST", "inbox", { clients: [acme], subject: "Rates", body: "x", money: true }, booker);
  const { id: rates } = await me.send(201, "POST", "inbox", { clients: [acme], subject: "Your rates", body: "We can do 900.", money: true });
  assert.ok((await boss.page("messages")).includes("Your rates") && (await boss.page()).includes("Your rates"));
  assert.ok(!(await junior.page("messages")).includes("Your rates") && !(await junior.page()).includes("Your rates"));
  await junior.page(`messages/${rates}`, 404);
  await junior.send(404, "POST", `messages/${rates}`, { body: "Hi" });
  // Ticking the box has no effect for someone who wouldn't see it afterwards.
  const { id: plain } = await junior.send(201, "POST", "messages", { subject: "Parking", body: "Where?", money: "on" });
  await junior.page(`messages/${plain}`);
});

test("one message to several people makes a conversation with each", async () => {
  const me = await agency();
  const [ada, bea, cyn] = [await me.model("Ada"), await me.model("Bea"), await me.model("Cyn")];
  const [mine, hers] = [await account(me, ada), await account(me, bea, { name: "Bea Test" })];
  const job = await me.booking({ title: "Beach shoot" }, [ada, bea, cyn]);
  const form = await expect(200, me.call, "GET", me.page(`inbox/new?job=${job}`));
  assert.ok(form.includes(ada) && form.includes(bea) && !form.includes(cyn), "only people who could read it");
  await me.send(409, "POST", "inbox", { models: [ada, cyn], subject: "Beach", body: "Bring a coat" });
  await me.send(400, "POST", "inbox", { subject: "Beach", body: "Bring a coat" });
  const { count } = await me.send(201, "POST", "inbox", { models: [ada, bea, ada], subject: "Beach", body: "Bring a coat", job_id: job });
  assert.equal(count, 2);
  const list = await mine.page("messages");
  assert.ok(list.includes("Bring a coat") && !list.includes("Bea Test") && !list.includes(bea));
  assert.ok((await hers.page("messages")).includes("Bring a coat"));
  const [{ id }] = sql("SELECT id FROM talks WHERE model_id = ?", ada);
  assert.ok((await expect(200, me.call, "GET", me.page(`inbox/${id}`))).includes("Beach shoot"));
});

test("people can take back what they wrote for an hour, and nobody else's", async () => {
  const me = await agency();
  const ada = await me.model("Ada");
  const mine = await account(me, ada);
  const { id } = await mine.send(201, "POST", "messages", { subject: "Question", body: "First" });
  await me.send(201, "POST", `inbox/${id}`, { body: "Oops, wrong person" });
  const [first, second] = sql("SELECT id FROM talk_lines WHERE talk_id = ? ORDER BY created_at, rowid", id).map((line) => line.id);
  await mine.send(404, "DELETE", `messages/${id}/lines/${second}`);
  await me.send(404, "DELETE", `inbox/${id}/lines/${first}`);
  await me.send(404, "DELETE", `inbox/${id}/lines/${second}`, undefined, await me.person("booker"));
  await me.send(200, "DELETE", `inbox/${id}/lines/${second}`);
  assert.ok(!(await mine.page()).includes("New message: Question"), "the news goes too");
  assert.ok((await inbox(me)).includes("Question"), "and it's the agency's turn again");
  sql("UPDATE talk_lines SET created_at = 1 WHERE id = ?", first);
  await mine.send(409, "DELETE", `messages/${id}/lines/${first}`);
  sql("UPDATE talk_lines SET created_at = ? WHERE id = ?", Date.now(), first);
  await mine.send(200, "DELETE", `messages/${id}/lines/${first}`);
  assert.deepEqual(sql("SELECT id FROM talks WHERE id = ?", id), []);
});

test("conversations follow a merged client and go when someone is erased", async () => {
  const me = await agency();
  const [ada, acme, old] = [await me.model("Ada"), await me.client("Acme"), await me.client("Acme Ltd")];
  const [mine, cam] = [await account(me, ada), await clientAccount(me, old)];
  await cam.send(201, "POST", "messages", { subject: "From the client", body: "Hello" });
  await mine.send(201, "POST", "messages", { subject: "From the model", body: "Hello" });
  await me.send(200, "POST", `clients/${acme}/merge`, { from: old });
  assert.ok((await expect(200, cam.call, "GET", `/client/${acme}/messages`)).includes("From the client"));
  const password = "a long test password";
  await me.send(200, "PUT", `clients/${acme}/status`, { status: "archived" });
  await me.send(200, "POST", "erase", { kind: "clients", id: acme, password });
  await me.send(200, "PUT", `models/${ada}/status`, { status: "archived" });
  await me.send(200, "POST", "erase", { kind: "models", id: ada, password });
  const left = await expect(200, me.call, "GET", me.page("team/notices"));
  assert.ok(!left.includes("From the client") && !left.includes("From the model"));
  assert.deepEqual(sql("SELECT t.id FROM talks t JOIN orgs o ON o.id = t.org_id WHERE o.handle = ?", me.handle), []);
});
