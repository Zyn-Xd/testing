import assert from "node:assert/strict";
import { test } from "node:test";
import { visitor, workspace } from "./helper.mjs";
import { addPerson, myId, newEmail, password, people } from "./team-steps.mjs";

test("roles are held to the rules", async () => {
  const me = await workspace();
  const [manager, booker, viewer] = await Promise.all(["manager", "booker", "viewer"].map((role) => addPerson(me, role)));
  const owner = await myId(me);
  const change = async (who, id, role) => (await who.call("PUT", me.api(`team/members/${id}`), { role })).status;
  assert.equal(await change(manager, owner, "viewer"), 409);
  assert.equal(await change(manager, booker.id, "owner"), 409);
  assert.equal(await change(manager, manager.id, "owner"), 409);
  assert.equal((await manager.call("DELETE", me.api(`team/members/${owner}`))).status, 409);
  assert.equal((await manager.call("POST", me.api("team/invites"), { email: newEmail(), role: "owner", days: 7 })).status, 403);
  assert.equal((await manager.call("POST", me.api("team/owner"), { person: manager.id, password })).status, 403);
  assert.equal((await manager.call("DELETE", me.api("team/settings"), { handle: me.handle, password })).status, 403);
  assert.equal(await change(booker, viewer.id, "booker"), 403);
  assert.equal((await booker.call("DELETE", me.api(`team/members/${viewer.id}`))).status, 409);
  assert.equal(await change(me, owner, "manager"), 409);
  assert.equal((await me.call("DELETE", me.api(`team/members/${owner}`))).status, 409);
  assert.equal(await change(me, "nobody", "viewer"), 404);
  assert.equal(await change(me, booker.id, "boss"), 400);
  assert.equal(await change(manager, booker.id, "viewer"), 200);
  assert.equal((await booker.call("GET", me.api("team/notices"))).data.notices[0].text, "Your role is now viewer.");

  // Addresses are only for people who run the team.
  assert.ok((await people(viewer, me)).every((p) => !("email" in p)));
  assert.ok(!(await viewer.call("GET", me.page("team"))).data.includes(me.email));
  for (const page of ["history", "settings"]) assert.equal((await viewer.call("GET", me.page(`team/${page}`))).status, 404);
  for (const path of ["history", "invites"]) assert.equal((await viewer.call("GET", me.api(`team/${path}`))).status, 403);

  // Removing a manager also ends the invites they made.
  const invite = await manager.call("POST", me.api("team/invites"), { email: newEmail(), role: "viewer", days: 7 });
  assert.equal((await me.call("DELETE", me.api(`team/members/${manager.id}`))).status, 200);
  assert.equal((await manager.call("GET", me.api("team/members"))).status, 404);
  assert.ok((await visitor()("GET", invite.data.path)).data.includes("doesn’t work"));
  assert.equal((await viewer.call("DELETE", me.api(`team/members/${viewer.id}`))).status, 200);
  assert.equal((await viewer.call("GET", me.page())).status, 404);
});

test("two owners leaving together leaves one", async () => {
  const me = await workspace();
  const [second, id] = await Promise.all([addPerson(me, "owner"), myId(me)]);
  const answers = await Promise.all([me.call("DELETE", me.api(`team/members/${id}`)), second.call("DELETE", me.api(`team/members/${second.id}`))]);
  assert.deepEqual(answers.map((a) => a.status).sort(), [200, 409]);
  const stayed = answers[0].status === 409 ? me : second;
  assert.deepEqual((await people(stayed, me)).map((p) => p.role), ["owner"]);
});

test("handing over the workspace", async () => {
  const me = await workspace();
  const next = await addPerson(me, "viewer");
  assert.equal((await me.call("POST", me.api("team/owner"), { person: next.id, password: "wrong" })).status, 403);
  assert.equal((await me.call("POST", me.api("team/owner"), { person: "nobody", password })).status, 404);
  assert.equal((await me.call("POST", me.api("team/owner"), { person: next.id, password })).status, 200);
  assert.deepEqual(Object.fromEntries((await people(next, me)).map((p) => [p.id === next.id ? "next" : "me", p.role])), { next: "owner", me: "manager" });
  assert.equal((await me.call("POST", me.api("team/owner"), { person: next.id, password })).status, 403);
});

test("another workspace's team is out of reach", async () => {
  const [me, other] = await Promise.all([workspace(), workspace()]);
  const id = await myId(me);
  const tries = [["GET", "members"], ["PUT", `members/${id}`, { role: "viewer" }], ["DELETE", `members/${id}`], ["POST", "owner", { person: id, password }], ["GET", "invites"], ["PUT", "settings", {}], ["PUT", "settings/address", {}], ["DELETE", "settings", {}], ["GET", "news"], ["GET", "notices"], ["GET", "history"]];
  for (const [method, path, body] of tries) assert.equal((await other.call(method, me.api(`team/${path}`), body)).status, 404, path);
  assert.equal((await other.call("PUT", other.api(`team/members/${id}`), { role: "viewer" })).status, 404);
  assert.equal((await other.call("DELETE", other.api(`team/members/${id}`))).status, 404);
  assert.equal((await other.call("GET", me.page("team"))).status, 404);
});
