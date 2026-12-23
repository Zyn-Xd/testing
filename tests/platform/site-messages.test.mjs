import assert from "node:assert/strict";
import { test } from "node:test";
import { site, visitor } from "./helper.mjs";
import { ok, publishedSite, startedSite } from "./site-helper.mjs";

const form = (part) => ({ lang: "en", page: "contact", name: "Test Sender", email: "Sender@Example.com", company: "Test Company", day: "2027-03-04", message: "Hello\nthere", website: "", ...part });
const inbox = async (me, show = "open") => {
  const html = ok(await me.call("GET", me.page(`site/messages?show=${show}`)));
  return [...new Set([...html.matchAll(/\\?"message\\?":\{\\?"id\\?":\\?"([0-9a-f-]{36})/g)].map((m) => m[1]))];
};

test("the contact form checks what it's sent", async () => {
  const me = await publishedSite();
  const path = `/api/m/${me.handle}/contact`;
  const guest = visitor();
  assert.match(ok(await guest("GET", me.url("/contact"))), /<form[^>]*method="post"/);
  ok(await guest("POST", path, form()), 201);
  assert.equal((await guest("POST", path, form({ email: "x" }))).status, 400);
  assert.equal((await visitor()("POST", path, form({ message: "" }))).status, 400);
  assert.equal((await visitor()("POST", path, form({ day: "2027-02-31" }))).status, 400);
  assert.equal((await visitor()("POST", path, form({ page: "about" }))).status, 404);
  assert.equal((await visitor()("POST", path, form(), { origin: "https://evil.example" })).status, 403);
  ok(await visitor()("POST", path, form({ website: "https://spam.example", name: "Robot" })), 201);
  assert.equal((await inbox(me)).length, 1, "the robot's message isn't kept");
  const off = await startedSite();
  assert.equal((await visitor()("POST", `/api/m/${off.handle}/contact`, form())).status, 404);
});

test("the form works without JavaScript", async () => {
  const me = await publishedSite();
  const send = (part) => fetch(`${site}/api/m/${me.handle}/contact`, { method: "POST", redirect: "manual", headers: { origin: site, "content-type": "application/x-www-form-urlencoded", "cf-connecting-ip": `10.9.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}` }, body: new URLSearchParams(form(part)) });
  const good = await send();
  assert.deepEqual([good.status, good.headers.get("location")], [303, `/m/${me.handle}/contact?sent=1#contact`]);
  assert.match((await send({ email: "x" })).headers.get("location"), /sent=0/);
  assert.match(ok(await visitor()("GET", me.url("/contact?sent=1"))), /Your message has arrived/);
  assert.equal((await inbox(me)).length, 1);
});

test("one visitor can't flood the inbox", async () => {
  const me = await publishedSite();
  const guest = visitor();
  const answers = [];
  for (let i = 0; i < 6; i++) answers.push((await guest("POST", `/api/m/${me.handle}/contact`, form())).status);
  assert.deepEqual(answers, [201, 201, 201, 201, 201, 429]);
});

test("a message becomes one client and one enquiry, once", async () => {
  const me = await publishedSite();
  const contact = async () => ok(await visitor()("POST", `/api/m/${me.handle}/contact`, form()), 201);
  await contact();
  const [id] = await inbox(me);
  const path = me.api(`site/messages/${id}/enquiry`);
  const fields = { client: "", name: "Test Company", email: "sender@example.com", title: "Spring shoot" };
  assert.equal((await me.call("POST", path, { ...fields, title: "" })).status, 400);
  assert.equal((await me.call("POST", path, { ...fields, client: crypto.randomUUID() })).status, 404);
  const answers = await Promise.all([1, 2, 3].map(() => me.call("POST", path, fields)));
  assert.deepEqual(answers.map((a) => a.status).sort(), [201, 409, 409]);
  const made = answers.find((a) => a.status === 201).data;
  const bookings = JSON.stringify(ok(await me.call("GET", me.api("bookings"))));
  assert.equal(bookings.split('"Spring shoot"').length - 1, 1, "only one enquiry");
  assert.ok(bookings.includes(made.job) && bookings.includes("2027-03-04"));
  assert.deepEqual(await inbox(me), []);
  assert.match(ok(await me.call("GET", me.page("site/messages?show=done"))), /Added as an enquiry/);
  assert.equal((await me.call("POST", path, fields)).status, 409);

  await contact();
  const [next] = await inbox(me);
  const reused = ok(await me.call("POST", me.api(`site/messages/${next}/enquiry`), { client: made.client, title: "Second shoot" }), 201);
  assert.equal(reused.client, made.client);
});

test("messages are marked, deleted and kept apart", async () => {
  const [me, other] = await Promise.all([publishedSite(), publishedSite()]);
  ok(await visitor()("POST", `/api/m/${me.handle}/contact`, form()), 201);
  const [id] = await inbox(me);
  const mine = me.api(`site/messages/${id}`);
  const theirs = other.api(`site/messages/${id}`);
  assert.deepEqual(await inbox(other), []);
  for (const [method, path, body] of [["PUT", theirs, { status: "done" }], ["DELETE", theirs], ["POST", `${theirs}/enquiry`, { title: "X", name: "X" }], ["PUT", mine, { status: "done" }]]) assert.equal((await other.call(method, path, body)).status, 404, `${method} ${path}`);
  ok(await me.call("PUT", mine, { status: "done" }));
  assert.deepEqual([await inbox(me), await inbox(me, "done")], [[], [id]]);
  assert.equal((await me.call("PUT", mine, { status: "x" })).status, 400);
  ok(await me.call("DELETE", mine));
  assert.deepEqual(await inbox(me, "done"), []);
});
