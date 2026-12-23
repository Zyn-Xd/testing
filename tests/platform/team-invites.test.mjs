import assert from "node:assert/strict";
import { test } from "node:test";
import { visitor, workspace } from "./helper.mjs";
import { newEmail, password } from "./team-steps.mjs";

test("an invite works once, for one address", async () => {
  const [me, other] = await Promise.all([workspace(), workspace()]);
  const email = newEmail();
  const made = await me.call("POST", me.api("team/invites"), { email: email.toUpperCase(), role: "booker", days: 3 });
  assert.equal(made.status, 201);
  const link = made.data.path;

  const page = await visitor()("GET", link);
  assert.equal(page.status, 200);
  assert.ok(page.data.includes(me.workspace) && page.data.includes("noindex"));
  assert.ok(!page.data.includes(email) && !page.data.includes(me.email), "no addresses on the page");

  const listed = (await me.call("GET", me.api("team/invites"))).data;
  assert.equal(listed.invites.length, 1);
  assert.ok(!JSON.stringify(listed).includes("hash"));
  assert.equal((await me.call("POST", me.api("team/invites"), { email, role: "viewer", days: 3 })).status, 409);

  assert.equal((await visitor()("POST", `/api${link}`, {})).status, 401);
  assert.equal((await other.call("POST", `/api${link}`, {})).status, 403);
  assert.equal((await visitor()("POST", `/api${link}/join`, { name: "X", email: newEmail(), password })).status, 403);
  assert.equal((await visitor()("POST", `/api${link}/join`, { name: "X", email, password: "short" })).status, 400);

  const twice = [visitor(), visitor()];
  const answers = await Promise.all(twice.map((call) => call("POST", `/api${link}/join`, { name: "New Booker", email, password })));
  assert.equal(answers.filter((a) => a.status === 201).length, 1, JSON.stringify(answers.map((a) => a.data)));
  const call = twice[answers.findIndex((a) => a.status === 201)];
  assert.equal((await call("GET", me.page("team"))).status, 200);
  assert.deepEqual((await call("GET", "/api/studio/workspaces")).data.workspaces.map((w) => [w.handle, w.role]), [[me.handle, "booker"]]);
  assert.equal((await visitor()("POST", `/api${link}/join`, { name: "X", email, password })).status, 404);
  assert.ok((await visitor()("GET", link)).data.includes("doesn’t work"));
  assert.equal((await me.call("POST", me.api("team/invites"), { email, role: "viewer", days: 3 })).status, 409);
});

test("someone with an account accepts while signed in", async () => {
  const [me, guest] = await Promise.all([workspace(), workspace("solo")]);
  const { data } = await me.call("POST", me.api("team/invites"), { email: guest.email, role: "viewer", days: 1 });
  assert.equal((await visitor()("POST", `/api${data.path}/join`, { name: "X", email: guest.email, password })).status, 409);
  assert.deepEqual((await guest.call("POST", `/api${data.path}`, {})).data, { handle: me.handle });
  assert.equal((await guest.call("POST", `/api${data.path}`, {})).status, 404);
  assert.equal((await guest.call("GET", "/api/studio/workspaces")).data.workspaces.length, 2);
});

test("invites can be cancelled and are limited", async () => {
  const [me, other] = await Promise.all([workspace(), workspace()]);
  const { data } = await me.call("POST", me.api("team/invites"), { email: newEmail(), role: "viewer", days: 1 });
  assert.equal((await other.call("DELETE", me.api(`team/invites/${data.id}`))).status, 404);
  assert.equal((await other.call("DELETE", other.api(`team/invites/${data.id}`))).status, 404);
  assert.equal((await me.call("DELETE", me.api(`team/invites/${data.id}`))).status, 200);
  assert.equal((await me.call("DELETE", me.api(`team/invites/${data.id}`))).status, 404);
  assert.ok((await visitor()("GET", data.path)).data.includes("doesn’t work"));
  for (const part of [{ days: 0 }, { days: 31 }, { days: "7" }, { role: "boss" }, { email: "x" }]) assert.equal((await me.call("POST", me.api("team/invites"), { email: newEmail(), role: "viewer", days: 7, ...part })).status, 400, JSON.stringify(part));
  // Sent together, so the limit has to hold in the SQL.
  const many = await Promise.all(Array.from({ length: 23 }, () => me.call("POST", me.api("team/invites"), { email: newEmail(), role: "viewer", days: 1 })));
  assert.equal(many.filter((a) => a.status === 201).length, 20);
  assert.equal((await me.call("GET", me.api("team/invites"))).data.invites.length, 20);
});

test("a lost invite gets a new link, and the old one ends", async () => {
  const [me, other] = await Promise.all([workspace(), workspace()]);
  const email = newEmail();
  const { data } = await me.call("POST", me.api("team/invites"), { email, role: "booker", days: 3 });
  const at = `team/invites/${data.id}`;
  assert.equal((await other.call("POST", other.api(at))).status, 404);
  const answer = await me.call("POST", me.api(at));
  assert.equal(answer.status, 201);
  assert.equal((await visitor()("GET", data.path)).status, 404, "the old link");
  assert.equal((await visitor()("GET", answer.data.path)).status, 200);
  const [open] = (await me.call("GET", me.api("team/invites"))).data.invites;
  assert.equal(Math.round((open.expires_at - Date.now()) / 86_400_000), 3);
  assert.equal((await visitor()("POST", `/api${answer.data.path}/join`, { name: "New Booker", email, password })).status, 201);
  assert.equal((await me.call("POST", me.api(at))).status, 404, "it has been used");
});
